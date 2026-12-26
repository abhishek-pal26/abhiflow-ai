"use strict";

const { getConfig, setSecurityHeaders, applyCors } = require("./_security");

module.exports = function handler(req, res) {
  const cfg = getConfig();
  setSecurityHeaders(res);

  if (!applyCors(req, res, cfg.allowedOrigins)) {
    return res.status(403).json({ error: "Origin not allowed by CORS policy." });
  }

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  return res.status(200).json({
    app: "AbhiFlow AI",
    version: "1.2-high-security-vercel",
    status: "ok",
    apiConfigured: Boolean(cfg.apiKey),
    limits: {
      maxInputChars: cfg.maxInputChars,
      perMin: cfg.ratePerMin,
      perDay: cfg.ratePerDay
    }
  });
};
