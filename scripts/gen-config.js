// Vercel build step: writes web/config.js from environment variables.
// Only PUBLIC values belong here; everything in config.js is visible to every visitor.
const fs = require("fs");
const pick = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "CONTRACT_ADDRESS", "AVAX_PKR"];
const cfg = {};
for (const k of pick) if (process.env[k]) cfg[k] = process.env[k];
const jwtRole = (() => { try { return JSON.parse(Buffer.from((cfg.SUPABASE_ANON_KEY || "").split(".")[1] || "", "base64").toString()).role; } catch { return null; } })();
if (jwtRole === "service_role" || /^sb_secret_/.test(cfg.SUPABASE_ANON_KEY || "")) {
  console.error("Refusing to publish a secret Supabase key. Use the anon public key."); process.exit(1);
}
fs.writeFileSync("web/config.js", `window.TAL_CONFIG = ${JSON.stringify(cfg, null, 2)};\n`);
console.log("web/config.js written with:", Object.keys(cfg).join(", ") || "(nothing, using defaults)");
