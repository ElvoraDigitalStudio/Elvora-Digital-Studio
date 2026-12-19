import { githubPagesOrigin, supportRequest, guestRequest } from "./support.mjs";
import { assets, adminPage } from "./site-content.mjs";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/ospiti" || url.pathname.startsWith("/api/ospiti/")) {
      return guestRequest(request, env);
    }
    if (url.pathname === "/api/contatti") {
      const fromGitHubPages = request.headers.get("Origin") === githubPagesOrigin;
      const headers = new Headers({ Vary: "Origin", "Cache-Control": "no-store" });
      if (fromGitHubPages) headers.set("Access-Control-Allow-Origin", githubPagesOrigin);
      if (request.method === "OPTIONS") {
        if (!fromGitHubPages || request.headers.get("Access-Control-Request-Method") !== "POST") {
          return new Response(null, { status: 403, headers });
        }
        headers.set("Access-Control-Allow-Methods", "POST");
        headers.set("Access-Control-Allow-Headers", "Content-Type");
        return new Response(null, { status: 204, headers });
      }
      const response = await supportRequest(request, env, adminPage);
      for (const [name, value] of headers) response.headers.set(name, value);
      return response;
    }
    if (/^\/(?:api\/(?:supporto|gestione)|gestione)(?:\/|$)/.test(url.pathname)) {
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
