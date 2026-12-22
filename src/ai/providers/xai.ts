import { createXai } from "@ai-sdk/xai";
import type { ModelInfo, ModelProvider } from "./types";
import { fetchProviderJson, sortModels, validateRequiredApiKey } from "./common";

const XAI_MODELS_ENDPOINT = "https://api.x.ai/v1/models";

type XaiModelsResponse = {
  data?: Array<{ id?: string }>;
};

export const xaiProvider: ModelProvider = {
  id: "xai",
  name: "xAI",
  apiKeyLabel: "xAI API key",
  apiKeyPlaceholder: "xai-...",
  supportsManualEntry: true,

  validateApiKey: validateRequiredApiKey,

  async fetchModels(apiKey: string): Promise<ModelInfo[]> {
    const data = await fetchProviderJson<XaiModelsResponse>(
      "xAI",
      XAI_MODELS_ENDPOINT,
      { headers: { Authorization: `Bearer ${apiKey.trim()}` } },
    );
    if (!Array.isArray(data.data)) {
      throw new Error("xAI returned an invalid models response");
    }
    return sortModels(
      data.data.flatMap((model) => {
        const id = model.id?.trim();
        return id ? [{ id, name: id }] : [];
      }),
    );
  },

  buildModel(modelId: string, apiKey: string) {
    const provider = createXai({ apiKey: apiKey.trim() });
    return provider(modelId);
  },
};
