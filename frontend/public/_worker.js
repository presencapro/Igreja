// Cloudflare Pages _worker.js (mantido sincronizado com cloudflare/worker.js)
// Permite que a aplicação também funcione em Cloudflare Pages com os mesmos proxies.

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
};

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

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
    return new Response(JSON.stringify({ error: err?.message || "Proxy error" }), {
      status: 502,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (
      request.method === "OPTIONS" &&
      (url.pathname.startsWith("/api-cancaonova") ||
        url.pathname.startsWith("/api-ftdv") ||
        url.pathname.startsWith("/api-santo"))
    ) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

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

    return env.ASSETS ? env.ASSETS.fetch(request) : fetch(request);
  },
};
