import { supportRequest } from "./support.mjs";
import { assets, adminPage } from "./site-content.mjs";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (/^\/(?:api\/(?:supporto|gestione|contatti)|gestione)(?:\/|$)/.test(url.pathname)) {
      return supportRequest(request, env, adminPage);
    }

    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405 });
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (!Object.hasOwn(assets, path)) return new Response("Pagina non trovata.", { status: 404 });
    const [type, zipped] = assets[path];
    const headers = {
      "Content-Type": type,
      "Cache-Control": path.startsWith("/assets/") ? "public, max-age=3600" : "no-cache",
      "X-Content-Type-Options": "nosniff"
    };
    if (request.method === "HEAD") return new Response(null, { headers });
    const bytes = Uint8Array.from(atob(zipped), character => character.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream, { headers });
  }
};
