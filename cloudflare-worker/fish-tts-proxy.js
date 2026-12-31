/**
 * Cloudflare Worker: Fish Audio TTS CORS Proxy
 *
 * Forwards requests to api.fish.audio and adds CORS headers.
 * Deploy on Cloudflare Workers, then set the worker URL in the app's
 * Fish Audio「代理」field. The app appends /v1/tts to this base URL.
 * The user's Fish Audio API key is forwarded, never stored.
 */

const FISH_API = "https://api.fish.audio";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, model",
  "Access-Control-Max-Age": "86400"
};

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "")) {
      return new Response(JSON.stringify({ ok: true, service: "fish-tts-cf-proxy" }), {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
      });
    }

    try {
      const targetUrl = `${FISH_API}${url.pathname}${url.search}`;
      const headers = new Headers();
      for (const name of ["Authorization", "Content-Type", "model"]) {
        if (request.headers.has(name)) headers.set(name, request.headers.get(name));
      }
      const response = await fetch(targetUrl, {
        method: request.method,
        headers,
        body: request.method === "POST" ? request.body : undefined
      });
      const responseHeaders = new Headers(response.headers);
      for (const [key, value] of Object.entries(CORS_HEADERS)) {
        responseHeaders.set(key, value);
      }
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: "Proxy error", message: err.message }), {
        status: 502,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
      });
    }
  }
};
