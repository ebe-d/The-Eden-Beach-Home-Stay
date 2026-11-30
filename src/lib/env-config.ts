/**
 * Resolves configuration values from AWS Amplify Hosting Secrets (`process.env.secrets` JSON)
 * first, falling back cleanly to standard environment variables (`process.env[key]`).
 */
export function parseAmplifySecretsJson(): Record<string, string> {
  const raw = process.env.secrets;
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const result: Record<string, string> = {};
      for (const [key, val] of Object.entries(parsed)) {
        if (typeof val === "string") {
          result[key] = val;
        }
      }
      return result;
    }
  } catch {
    // Ignore malformed secrets JSON and fall back to process.env
  }
  return {};
}

export function resolveEnvOrSecret(key: string): string | undefined {
  const secretsMap = parseAmplifySecretsJson();
  const secretVal = secretsMap[key];
  if (typeof secretVal === "string" && secretVal.length > 0) {
    return secretVal;
  }
  return process.env[key];
}
