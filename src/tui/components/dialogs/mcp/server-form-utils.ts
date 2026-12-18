export function parseStringArray(value: string, label: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value || "[]");
  } catch {
    throw new Error(`${label} must be a valid JSON array of strings.`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`${label} must be a valid JSON array of strings.`);
  }
  const result: string[] = [];
  for (const item of parsed) {
    if (typeof item !== "string") {
      throw new Error(`${label} must be a valid JSON array of strings.`);
    }
    result.push(item);
  }
  return result;
}

export function parseStringRecord(
  value: string,
  label: string,
): Record<string, string> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value || "{}");
  } catch {
    throw new Error(`${label} must be a valid JSON object with string values.`);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${label} must be a valid JSON object with string values.`);
  }
  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(parsed)) {
    if (typeof item !== "string") {
      throw new Error(`${label} must be a valid JSON object with string values.`);
    }
    result[key] = item;
  }
  return result;
}
