/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");

const ENV_PREFIXES = [
  "ADMIN_",
  "NEXT_PUBLIC_",
  "WHATSAPP_",
  "RAZORPAY_",
  "CLOUDINARY_",
];
const EXACT_KEYS = new Set(["DATABASE_URL"]);

function isExportableKey(key) {
  return EXACT_KEYS.has(key) || ENV_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function parseAmplifySecrets() {
  const raw = process.env.secrets;
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    console.warn("Warning: process.env.secrets is present but could not be parsed as JSON.");
  }
  return {};
}

// Merge AWS Amplify Hosting environment variables with AWS Amplify Secrets JSON
const mergedEnv = { ...process.env };
const amplifySecrets = parseAmplifySecrets();
for (const [key, val] of Object.entries(amplifySecrets)) {
  if (typeof val === "string" && val.length > 0) {
    mergedEnv[key] = val;
  } else if (val !== undefined && val !== null) {
    mergedEnv[key] = String(val);
  }
}

// Remove any earlier values for matching keys in .env.production so updates in Amplify always win cleanly
const existingContent = fs.existsSync(".env.production")
  ? fs.readFileSync(".env.production", "utf8")
  : "";
const preservedLines = existingContent
  .split("\n")
  .filter((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return true;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) return true;
    const key = trimmed.slice(0, eqIndex).trim();
    return !isExportableKey(key);
  });

const exportEntries = Object.entries(mergedEnv).filter(
  ([k, v]) => isExportableKey(k) && typeof v === "string"
);

const exportLines = exportEntries.map(([k, v]) => `${k}=${JSON.stringify(v)}`);

// Also keep process.env.secrets itself if present so runtime SSR routes can inspect secrets if needed
if (typeof process.env.secrets === "string" && process.env.secrets.length > 0) {
  exportLines.push(`secrets=${JSON.stringify(process.env.secrets)}`);
}

const nextOutput = [...preservedLines.filter((l, i, arr) => !(i === arr.length - 1 && l === "")), ...exportLines, ""].join("\n");

if (exportEntries.length > 0) {
  fs.writeFileSync(".env.production", nextOutput, "utf8");
  console.log(
    `Successfully wrote ${exportEntries.length} Amplify runtime environment/secret variables to .env.production`
  );
} else {
  console.log("No matching Amplify environment variables or secrets found in process.env");
}
