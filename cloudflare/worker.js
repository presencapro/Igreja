// Cloudflare Worker:
// 1. Proxies sem CORS para Santo do Dia (Canção Nova, Fonte Divina, API Liturgia)
// 2. API completa de Autenticação Admin, Configurações do Site e Álbum de Fotos usando Cloudflare KV (env.ALBUNS_KV)
// 3. Pass-through para os assets estáticos da SPA (env.ASSETS)

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
};

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const SUPPORTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const MAX_PHOTO_SIZE = 10 * 1024 * 1024; // 10 MB
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
const ALBUNS_KEY = "albuns_data";
const SITE_KEY = "site_data";
const COOKIE_NAME = "admin_token";

// ==================== Helpers Gerais ====================

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToString(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function hmacSign(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return bytesToBase64Url(new Uint8Array(sig));
}

function getAuthSecret(env) {
  return env?.AUTH_SECRET || env?.ADMIN_PASSWORD || "";
}

async function createAuthToken(email, env) {
  const secret = getAuthSecret(env);
  const payloadStr = JSON.stringify({ email, exp: Date.now() + TOKEN_TTL_MS });
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(payloadStr));
  const sig = await hmacSign(secret, payloadB64);
  return `cf.${payloadB64}.${sig}`;
}

async function verifyAuthToken(token, env) {
  if (!token || !token.startsWith("cf.")) return null;
  const secret = getAuthSecret(env);
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, payloadB64, sig] = parts;

  const expectedSig = await hmacSign(secret, payloadB64);
  if (sig.length !== expectedSig.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) {
    diff |= sig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  if (diff !== 0) return null;

  try {
    const decoded = JSON.parse(base64UrlToString(payloadB64));
    if (!decoded?.email || !decoded?.exp || decoded.exp < Date.now()) {
      return null;
    }
    const adminEmail = (env?.ADMIN_EMAIL || "").trim().toLowerCase();
    if (adminEmail && decoded.email.toLowerCase() !== adminEmail) {
      return null;
    }
    return decoded.email;
  } catch {
    return null;
  }
}

function extractToken(request) {
  const auth = request.headers.get("Authorization") || "";
  if (auth.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  const cookieHeader = request.headers.get("Cookie") || "";
  for (const part of cookieHeader.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE_NAME) {
      return decodeURIComponent(v.join("="));
    }
  }
  return null;
}

async function requireAdmin(request, env) {
  const token = extractToken(request);
  const email = await verifyAuthToken(token, env);
  if (!email) return null;
  return email;
}

// ==================== Helpers KV (Álbuns & Site) ====================

function getKv(env) {
  return env?.ALBUNS_KV || null;
}

async function readAlbunsData(env) {
  const kv = getKv(env);
  if (!kv) return { albuns: [] };
  try {
    const raw = await kv.get(ALBUNS_KEY, { type: "json" });
    if (raw && Array.isArray(raw.albuns)) {
      return raw;
    }
  } catch {
    // fallback vazio
  }
  return { albuns: [] };
}

async function writeAlbunsData(env, data) {
  const kv = getKv(env);
  if (!kv) {
    throw new Error(
      "Armazenamento ALBUNS_KV não configurado no Cloudflare Worker. Vincule o KV Namespace 'ALBUNS_KV' nas configurações do Worker."
    );
  }
  await kv.put(ALBUNS_KEY, JSON.stringify(data));
}

function formatAlbumSummary(album) {
  return {
    ...album,
    coverUrl: album.coverUrl || album.photos?.[0]?.url || "",
    photosCount: album.photos?.length ?? 0,
  };
}

// ==================== Handlers da API Interna (/api/*) ====================

async function handleApiRequest(request, env, url) {
  const method = request.method.toUpperCase();
  const path = url.pathname.replace(/^\/api/, "") || "/";

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  // ---------- AUTH ----------
  if (path === "/auth/login" && method === "POST") {
    const adminEmail = (env?.ADMIN_EMAIL || "").trim().toLowerCase();
    const adminPassword = env?.ADMIN_PASSWORD || "";

    if (!adminEmail || !adminPassword) {
      return jsonResponse(
        {
          message:
            "Login não configurado no Cloudflare. Defina as variáveis ADMIN_EMAIL e ADMIN_PASSWORD nas configurações do Worker.",
        },
        500
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ message: "Requisição inválida." }, 400);
    }

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return jsonResponse({ message: "Email e senha são obrigatórios." }, 400);
    }

    if (email !== adminEmail || password !== adminPassword) {
      return jsonResponse({ message: "Email ou senha inválidos." }, 401);
    }

    const accessToken = await createAuthToken(adminEmail, env);
    const cookie = `${COOKIE_NAME}=${encodeURIComponent(accessToken)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}`;

    return jsonResponse(
      {
        accessToken,
        user: { id: "admin", email: adminEmail, role: "admin" },
      },
      200,
      { "Set-Cookie": cookie }
    );
  }

  if (path === "/auth/me" && method === "GET") {
    const email = await requireAdmin(request, env);
    if (!email) {
      return jsonResponse({ authenticated: false, message: "Não autenticado." }, 401);
    }
    return jsonResponse({ authenticated: true, role: "admin", email });
  }

  if (path === "/auth/logout" && method === "POST") {
    const clearCookie = `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
    return jsonResponse({ ok: true }, 200, { "Set-Cookie": clearCookie });
  }

  // ---------- SITE ----------
  if (path === "/site" && method === "GET") {
    const kv = getKv(env);
    if (!kv) return jsonResponse({ message: "Sem dados remotos." }, 404);
    const saved = await kv.get(SITE_KEY, { type: "json" });
    if (!saved) return jsonResponse({ message: "Sem dados remotos." }, 404);
    return jsonResponse(saved);
  }

  if (path === "/site" && method === "PUT") {
    const admin = await requireAdmin(request, env);
    if (!admin) return jsonResponse({ message: "Não autenticado." }, 401);
    const kv = getKv(env);
    if (!kv) {
      return jsonResponse(
        { message: "Armazenamento ALBUNS_KV não configurado no Cloudflare Worker." },
        500
      );
    }
    const body = await request.json();
    await kv.put(SITE_KEY, JSON.stringify(body));
    return jsonResponse(body);
  }

  // ---------- ÁLBUNS: MÍDIA ----------
  const mediaMatch = path.match(/^\/albuns\/media\/([^/]+)\/([^/]+)$/);
  if (mediaMatch && (method === "GET" || method === "HEAD")) {
    const [, albumId, photoId] = mediaMatch;
    const kv = getKv(env);
    if (!kv) return new Response("Not found", { status: 404 });

    const kvKey = `photo:${albumId}:${photoId}`;
    const result = await kv.getWithMetadata(kvKey, { type: "arrayBuffer" });
    if (!result || !result.value) {
      return new Response("Foto não encontrada", { status: 404 });
    }

    return new Response(method === "HEAD" ? null : result.value, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": result.metadata?.contentType || "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  // ---------- ÁLBUNS: LISTAR E CRIAR ----------
  if (path === "/albuns" && method === "GET") {
    const data = await readAlbunsData(env);
    const list = [...data.albuns]
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
      .map(formatAlbumSummary);
    return jsonResponse(list);
  }

  if (path === "/albuns" && method === "POST") {
    const admin = await requireAdmin(request, env);
    if (!admin) return jsonResponse({ message: "Não autenticado." }, 401);

    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ message: "Dados inválidos." }, 400);
    }

    const title = String(body.title || "").trim();
    if (title.length < 2) {
      return jsonResponse(
        { message: "O título do álbum deve ter pelo menos 2 caracteres." },
        400
      );
    }

    try {
      const data = await readAlbunsData(env);
      const baseSlug = slugify(title) || `album-${Date.now()}`;
      let slug = baseSlug;
      let counter = 2;
      while (data.albuns.some((a) => a.slug === slug)) {
        slug = `${baseSlug}-${counter++}`;
      }

      const now = new Date().toISOString();
      const album = {
        id: crypto.randomUUID(),
        slug,
        title,
        description: String(body.description || "").trim(),
        date: String(body.date || "").trim(),
        coverUrl: String(body.coverUrl || "").trim(),
        photos: [],
        createdAt: now,
        updatedAt: now,
      };

      data.albuns.unshift(album);
      await writeAlbunsData(env, data);
      return jsonResponse(formatAlbumSummary(album), 201);
    } catch (err) {
      return jsonResponse({ message: err?.message || "Erro ao criar álbum." }, 500);
    }
  }

  // ---------- ÁLBUNS: UPLOAD DE FOTOS ----------
  const uploadMatch = path.match(/^\/albuns\/([^/]+)\/fotos$/);
  if (uploadMatch && method === "POST") {
    const admin = await requireAdmin(request, env);
    if (!admin) return jsonResponse({ message: "Não autenticado." }, 401);

    const kv = getKv(env);
    if (!kv) {
      return jsonResponse(
        { message: "Armazenamento ALBUNS_KV não configurado no Cloudflare Worker." },
        500
      );
    }

    const albumIdOrSlug = decodeURIComponent(uploadMatch[1]);
    const data = await readAlbunsData(env);
    const index = data.albuns.findIndex(
      (a) => a.id === albumIdOrSlug || a.slug === albumIdOrSlug
    );
    if (index === -1) {
      return jsonResponse({ message: "Álbum não encontrado." }, 404);
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return jsonResponse({ message: "Formato de upload inválido." }, 400);
    }

    const files = formData.getAll("photos").filter((f) => f && typeof f.arrayBuffer === "function");
    const caption = String(formData.get("caption") || "").trim();

    if (files.length === 0) {
      return jsonResponse({ message: "Selecione ao menos uma foto para enviar." }, 400);
    }

    const album = data.albuns[index];
    const added = [];

    for (const file of files) {
      const contentType = (file.type || "image/jpeg").toLowerCase();
      if (!SUPPORTED_IMAGE_TYPES.has(contentType)) {
        return jsonResponse(
          { message: `Formato não suportado (${file.name}). Envie JPG, PNG, WebP ou GIF.` },
          400
        );
      }
      if (file.size > MAX_PHOTO_SIZE) {
        return jsonResponse(
          { message: `A foto "${file.name}" excede o limite de 10 MB.` },
          400
        );
      }

      const photoId = crypto.randomUUID();
      const buffer = await file.arrayBuffer();
      const kvKey = `photo:${album.id}:${photoId}`;

      await kv.put(kvKey, buffer, { metadata: { contentType } });

      added.push({
        id: photoId,
        url: `/api/albuns/media/${album.id}/${photoId}`,
        kvKey,
        caption,
        createdAt: new Date().toISOString(),
      });
    }

    album.photos = [...(album.photos || []), ...added];
    if (!album.coverUrl && album.photos.length > 0) {
      album.coverUrl = album.photos[0].url;
    }
    album.updatedAt = new Date().toISOString();
    data.albuns[index] = album;

    await writeAlbunsData(env, data);
    return jsonResponse(formatAlbumSummary(album), 201);
  }

  // ---------- ÁLBUNS: ADICIONAR FOTO POR URL ----------
  const urlPhotoMatch = path.match(/^\/albuns\/([^/]+)\/fotos\/url$/);
  if (urlPhotoMatch && method === "POST") {
    const admin = await requireAdmin(request, env);
    if (!admin) return jsonResponse({ message: "Não autenticado." }, 401);

    const albumIdOrSlug = decodeURIComponent(urlPhotoMatch[1]);
    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ message: "Dados inválidos." }, 400);
    }

    const photoUrl = String(body.url || "").trim();
    if (!/^https?:\/\/.+/i.test(photoUrl)) {
      return jsonResponse({ message: "Informe uma URL válida começando com http:// ou https://." }, 400);
    }

    try {
      const data = await readAlbunsData(env);
      const index = data.albuns.findIndex(
        (a) => a.id === albumIdOrSlug || a.slug === albumIdOrSlug
      );
      if (index === -1) {
        return jsonResponse({ message: "Álbum não encontrado." }, 404);
      }

      const album = data.albuns[index];
      const photo = {
        id: crypto.randomUUID(),
        url: photoUrl,
        caption: String(body.caption || "").trim(),
        createdAt: new Date().toISOString(),
      };

      album.photos = [...(album.photos || []), photo];
      if (!album.coverUrl) {
        album.coverUrl = photo.url;
      }
      album.updatedAt = new Date().toISOString();
      data.albuns[index] = album;

      await writeAlbunsData(env, data);
      return jsonResponse(formatAlbumSummary(album), 201);
    } catch (err) {
      return jsonResponse({ message: err?.message || "Erro ao adicionar foto." }, 500);
    }
  }

  // ---------- ÁLBUNS: EXCLUIR FOTO ----------
  const deletePhotoMatch = path.match(/^\/albuns\/([^/]+)\/fotos\/([^/]+)$/);
  if (deletePhotoMatch && method === "DELETE") {
    const admin = await requireAdmin(request, env);
    if (!admin) return jsonResponse({ message: "Não autenticado." }, 401);

    const albumIdOrSlug = decodeURIComponent(deletePhotoMatch[1]);
    const photoId = decodeURIComponent(deletePhotoMatch[2]);

    try {
      const data = await readAlbunsData(env);
      const index = data.albuns.findIndex(
        (a) => a.id === albumIdOrSlug || a.slug === albumIdOrSlug
      );
      if (index === -1) {
        return jsonResponse({ message: "Álbum não encontrado." }, 404);
      }

      const album = data.albuns[index];
      const pIdx = (album.photos || []).findIndex((p) => p.id === photoId);
      if (pIdx === -1) {
        return jsonResponse({ message: "Foto não encontrada." }, 404);
      }

      const [removed] = album.photos.splice(pIdx, 1);
      if (album.coverUrl === removed.url) {
        album.coverUrl = album.photos[0]?.url || "";
      }
      album.updatedAt = new Date().toISOString();
      data.albuns[index] = album;

      await writeAlbunsData(env, data);

      const kv = getKv(env);
      if (kv && removed.kvKey) {
        await kv.delete(removed.kvKey).catch(() => {});
      }

      return jsonResponse(formatAlbumSummary(album));
    } catch (err) {
      return jsonResponse({ message: err?.message || "Erro ao remover foto." }, 500);
    }
  }

  // ---------- ÁLBUNS: DETALHE, EDITAR E EXCLUIR ----------
  const albumMatch = path.match(/^\/albuns\/([^/]+)$/);
  if (albumMatch) {
    const albumIdOrSlug = decodeURIComponent(albumMatch[1]);

    if (method === "GET") {
      const data = await readAlbunsData(env);
      const album = data.albuns.find(
        (a) => a.id === albumIdOrSlug || a.slug === albumIdOrSlug
      );
      if (!album) {
        return jsonResponse({ message: "Álbum não encontrado." }, 404);
      }
      return jsonResponse(formatAlbumSummary(album));
    }

    if (method === "PUT") {
      const admin = await requireAdmin(request, env);
      if (!admin) return jsonResponse({ message: "Não autenticado." }, 401);

      let body = {};
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ message: "Dados inválidos." }, 400);
      }

      try {
        const data = await readAlbunsData(env);
        const index = data.albuns.findIndex(
          (a) => a.id === albumIdOrSlug || a.slug === albumIdOrSlug
        );
        if (index === -1) {
          return jsonResponse({ message: "Álbum não encontrado." }, 404);
        }

        const current = data.albuns[index];
        const updated = {
          ...current,
          title:
            body.title !== undefined
              ? String(body.title).trim() || current.title
              : current.title,
          description:
            body.description !== undefined
              ? String(body.description).trim()
              : current.description,
          date:
            body.date !== undefined ? String(body.date).trim() : current.date,
          coverUrl:
            body.coverUrl !== undefined
              ? String(body.coverUrl).trim()
              : current.coverUrl,
          updatedAt: new Date().toISOString(),
        };

        data.albuns[index] = updated;
        await writeAlbunsData(env, data);
        return jsonResponse(formatAlbumSummary(updated));
      } catch (err) {
        return jsonResponse({ message: err?.message || "Erro ao atualizar álbum." }, 500);
      }
    }

    if (method === "DELETE") {
      const admin = await requireAdmin(request, env);
      if (!admin) return jsonResponse({ message: "Não autenticado." }, 401);

      try {
        const data = await readAlbunsData(env);
        const index = data.albuns.findIndex(
          (a) => a.id === albumIdOrSlug || a.slug === albumIdOrSlug
        );
        if (index === -1) {
          return jsonResponse({ message: "Álbum não encontrado." }, 404);
        }

        const [removed] = data.albuns.splice(index, 1);
        await writeAlbunsData(env, data);

        const kv = getKv(env);
        if (kv) {
          for (const photo of removed.photos || []) {
            if (photo.kvKey) {
              await kv.delete(photo.kvKey).catch(() => {});
            }
          }
        }

        return jsonResponse({ deleted: true, id: removed.id });
      } catch (err) {
        return jsonResponse({ message: err?.message || "Erro ao excluir álbum." }, 500);
      }
    }
  }

  return jsonResponse({ message: "Rota de API não encontrada." }, 404);
}

// ==================== Proxies Externos (Santo do Dia) ====================

async function proxyRequest(targetUrl, extraHeaders = {}, defaultContentType = "text/html; charset=utf-8") {
  try {
    const resp = await fetch(targetUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
        ...extraHeaders,
      },
    });

    const headers = new Headers(CORS_HEADERS);
    headers.set("Content-Type", resp.headers.get("content-type") || defaultContentType);
    headers.set("Cache-Control", "public, max-age=600");

    return new Response(resp.body, {
      status: resp.status,
      statusText: resp.statusText,
      headers,
    });
  } catch (err) {
    return jsonResponse({ error: err?.message || "Proxy error" }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 0. API Interna no Cloudflare Worker (Auth, Site e Álbum de Fotos)
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return handleApiRequest(request, env, url);
    }

    if (
      request.method === "OPTIONS" &&
      (url.pathname.startsWith("/api-cancaonova") ||
        url.pathname.startsWith("/api-ftdv") ||
        url.pathname.startsWith("/api-santo"))
    ) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // 1. Proxy Canção Nova Santo do Dia
    if (url.pathname === "/api-cancaonova" || url.pathname.startsWith("/api-cancaonova/")) {
      const targetPath = url.pathname.replace(/^\/api-cancaonova/, "") || "/";
      const targetUrl = `https://santo.cancaonova.com${targetPath}${url.search}`;
      return proxyRequest(
        targetUrl,
        {
          Referer: "https://santo.cancaonova.com/",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        "text/html; charset=utf-8"
      );
    }

    // 2. Proxy Fonte Divina (HTML completo com payload __next_f)
    if (url.pathname === "/api-ftdv" || url.pathname.startsWith("/api-ftdv/")) {
      const targetPath = url.pathname.replace(/^\/api-ftdv/, "") || "/";
      const targetUrl = `https://www.ftdv.app${targetPath}${url.search}`;
      return proxyRequest(
        targetUrl,
        {
          Referer: "https://www.ftdv.app/",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        "text/html; charset=utf-8"
      );
    }

    // 3. Proxy API Liturgia Diária / Santo (Vercel)
    if (url.pathname === "/api-santo" || url.pathname.startsWith("/api-santo/")) {
      const targetPath = url.pathname.replace(/^\/api-santo/, "") || "/";
      const targetUrl = `https://api-liturgia-diaria.vercel.app${targetPath}${url.search}`;
      return proxyRequest(
        targetUrl,
        {
          Accept: "application/json,text/plain,*/*",
        },
        "application/json; charset=utf-8"
      );
    }

    // Pass-through padrão para assets estáticos (SPA)
    return env?.ASSETS ? env.ASSETS.fetch(request) : fetch(request);
  },
};
