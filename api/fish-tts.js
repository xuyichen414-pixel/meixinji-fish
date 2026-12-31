/**
 * Vercel Serverless Function: Fish Audio TTS Proxy
 *
 * POST /api/fish-tts → forwards to https://api.fish.audio/v1/tts
 * The Fish Audio API key arrives in the Authorization header from the
 * user's own browser and is never stored here.
 */

export const config = {
  maxDuration: 60
};

const UPSTREAM = "https://api.fish.audio/v1/tts";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, model");
  res.setHeader("Access-Control-Max-Age", "86400");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return res.status(200).json({ ok: true, service: "fish-tts-proxy", ts: Date.now() });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = req.headers["authorization"];
  if (!authHeader) {
    return res.status(401).json({ error: "Missing Authorization header" });
  }

  try {
    let bodyToSend;
    if (typeof req.body === "string") {
      bodyToSend = req.body;
    } else if (req.body && typeof req.body === "object") {
      bodyToSend = JSON.stringify(req.body);
    } else {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      bodyToSend = Buffer.concat(chunks).toString("utf-8");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55000);
    const upstream = await fetch(UPSTREAM, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader,
        model: req.headers["model"] || "s2.1-pro-free"
      },
      body: bodyToSend,
      signal: controller.signal
    });
    clearTimeout(timer);

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "audio/mpeg");
    return res.status(upstream.status).send(buf);
  } catch (e) {
    console.error("[fish-tts] Proxy error:", e);
    if (e.name === "AbortError") {
      return res.status(504).json({ error: "Upstream timeout" });
    }
    return res.status(502).json({ error: `Proxy error: ${e.message}` });
  }
}
