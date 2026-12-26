"use strict";

const {
  getConfig,
  setSecurityHeaders,
  applyCors,
  checkRateLimit,
  buildSystemInstruction,
  isPromptInjection,
  sanitizeHistory,
  callGeminiWithRetry
} = require("./_security");

module.exports = async function handler(req, res) {
  const cfg = getConfig();
  setSecurityHeaders(res);

  if (!applyCors(req, res, cfg.allowedOrigins)) {
    return res.status(403).json({ error: "Origin not allowed by CORS policy." });
  }

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  const rl = checkRateLimit(req, cfg);
  if (!rl.ok) {
    return res.status(429).json({ error: rl.error });
  }

  if (!cfg.apiKey) {
    return res.status(503).json({
      error:
        "Server configuration incomplete: GEMINI_API_KEY is missing in Environment Variables."
    });
  }

  try {
    let body = req.body;
    if (typeof body === "string") {
      if (Buffer.byteLength(body, "utf8") > 65536) {
        return res.status(413).json({ error: "Request payload exceeds 64KB limit." });
      }
      body = JSON.parse(body);
    } else if (body && typeof body === "object") {
      if (Buffer.byteLength(JSON.stringify(body), "utf8") > 65536) {
        return res.status(413).json({ error: "Request payload exceeds 64KB limit." });
      }
    } else {
      body = {};
    }

    const message = typeof body.message === "string" ? body.message.trim() : "";
    const mode = body.mode === "general" ? "general" : "office";
    const language = ["hinglish", "en", "hi"].includes(body.language)
      ? body.language
      : "hinglish";

    if (!message) {
      return res.status(400).json({ error: "Please enter a message first." });
    }

    if (message.length > cfg.maxInputChars) {
      return res.status(400).json({
        error: `Message exceeds the ${cfg.maxInputChars}-character safety limit.`
      });
    }

    if (isPromptInjection(message)) {
      return res.status(400).json({
        error:
          "This request looks like an attempt to alter system rules or inspect secrets, which is blocked for security."
      });
    }

    const history = sanitizeHistory(
      body.history,
      cfg.maxHistoryTurns,
      cfg.maxInputChars
    );
    const contents = [...history, { role: "user", parts: [{ text: message }] }];
    const temperature = mode === "office" ? 0.2 : 0.6;

    const geminiPayload = {
      systemInstruction: {
        parts: [{ text: buildSystemInstruction(mode, language) }]
      },
      contents,
      generationConfig: {
        temperature,
        maxOutputTokens: 2048
      }
    };

    const data = await callGeminiWithRetry(geminiPayload, cfg);
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const reply = parts
      .map((p) => (typeof p.text === "string" ? p.text : ""))
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "The AI returned an empty response. Please rephrase and try again."
      });
    }

    return res.status(200).json({
      reply,
      meta: { mode, language, temperature }
    });
  } catch (err) {
    const status = err.statusCode || 500;
    if (err instanceof SyntaxError) {
      return res.status(400).json({ error: "Invalid JSON request body." });
    }
    if (status === 429) {
      return res.status(429).json({
        error: "Gemini API quota or rate limit reached. Please try again shortly."
      });
    }
    if (status === 504) {
      return res.status(504).json({
        error: "Request timed out. Please try a shorter prompt or retry."
      });
    }
    if (status === 401 || status === 403) {
      return res.status(502).json({
        error: "API authentication failed on server. Check GEMINI_API_KEY."
      });
    }
    return res.status(502).json({
      error: "Unable to complete request right now. Please try again."
    });
  }
};
