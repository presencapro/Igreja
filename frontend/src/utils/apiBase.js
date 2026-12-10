// Resolve automaticamente a URL base da API:
// - Se VITE_BACKEND_URL estiver definido, usa ele.
// - Em localhost/127.0.0.1, aponta para o backend local (http://localhost:3000).
// - Em produção (Cloudflare Workers), usa a API integrada no próprio Worker (/api).

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

export const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL ||
  (isLocalhost ? "http://localhost:3000" : "/api");
