import type { ApiKeyValidation, ModelInfo } from "./types";

export function validateRequiredApiKey(key: string): ApiKeyValidation {
  return key.trim()
    ? { ok: true }
    : { ok: false, error: "API key is required" };
}

export async function fetchProviderJson<T>(
  providerName: string,
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`${providerName} responded with ${response.status}`);
  }
  return (await response.json()) as T;
}

export function sortModels(models: ModelInfo[]): ModelInfo[] {
  return models.sort((a, b) => a.name.localeCompare(b.name));
}
