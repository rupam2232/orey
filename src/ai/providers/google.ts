import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { ModelInfo, ModelProvider } from "./types";
import { fetchProviderJson, sortModels, validateRequiredApiKey } from "./common";

const GOOGLE_MODELS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models";

type GoogleModelsResponse = {
  models?: Array<{
    name?: string;
    displayName?: string;
    description?: string;
    inputTokenLimit?: number;
    supportedGenerationMethods?: string[];
  }>;
  nextPageToken?: string;
};

export const googleProvider: ModelProvider = {
  id: "google",
  name: "Google",
  apiKeyLabel: "Google AI API key",
  apiKeyPlaceholder: "AIza...",
  supportsManualEntry: true,

  validateApiKey: validateRequiredApiKey,

  async fetchModels(apiKey: string): Promise<ModelInfo[]> {
    const models: ModelInfo[] = [];
    let pageToken: string | undefined;
    const seenPageTokens = new Set<string>();

    do {
      const url = new URL(GOOGLE_MODELS_ENDPOINT);
      url.searchParams.set("pageSize", "1000");
      if (pageToken) url.searchParams.set("pageToken", pageToken);

      const data = await fetchProviderJson<GoogleModelsResponse>(
        "Google",
        url.toString(),
        { headers: { "x-goog-api-key": apiKey.trim() } },
      );
      if (!Array.isArray(data.models)) {
        throw new Error("Google returned an invalid models response");
      }

      for (const model of data.models) {
        const resourceName = model.name?.trim();
        if (
          !resourceName ||
          !model.supportedGenerationMethods?.includes("generateContent")
        ) {
          continue;
        }
        const id = resourceName.replace(/^models\//, "");
        models.push({
          id,
          name: model.displayName?.trim() || id,
          description: model.description,
          contextLength: model.inputTokenLimit,
        });
      }

      const nextPageToken = data.nextPageToken?.trim();
      if (!nextPageToken) break;
      if (seenPageTokens.has(nextPageToken)) {
        throw new Error("Google returned an invalid models pagination response");
      }
      seenPageTokens.add(nextPageToken);
      pageToken = nextPageToken;
    } while (true);

    return sortModels(models);
  },

  buildModel(modelId: string, apiKey: string) {
    const provider = createGoogleGenerativeAI({ apiKey: apiKey.trim() });
    return provider(modelId);
  },
};
