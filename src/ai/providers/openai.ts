import { createOpenAI } from "@ai-sdk/openai";
import type { ModelInfo, ModelProvider } from "./types";
import { fetchProviderJson, sortModels, validateRequiredApiKey } from "./common";

const OPENAI_MODELS_ENDPOINT = "https://api.openai.com/v1/models";

type OpenAIModelsResponse = {
  data?: Array<{ id?: string }>;
};

export const openaiProvider: ModelProvider = {
  id: "openai",
  name: "OpenAI",
  apiKeyLabel: "OpenAI API key",
  apiKeyPlaceholder: "sk-...",
  supportsManualEntry: true,

  validateApiKey: validateRequiredApiKey,

  async fetchModels(apiKey: string): Promise<ModelInfo[]> {
    const data = await fetchProviderJson<OpenAIModelsResponse>(
      "OpenAI",
      OPENAI_MODELS_ENDPOINT,
      { headers: { Authorization: `Bearer ${apiKey.trim()}` } },
    );
    if (!Array.isArray(data.data)) {
      throw new Error("OpenAI returned an invalid models response");
    }
    return sortModels(
      data.data.flatMap((model) => {
        const id = model.id?.trim();
        return id ? [{ id, name: id }] : [];
      }),
    );
  },

  buildModel(modelId: string, apiKey: string) {
    const provider = createOpenAI({ apiKey: apiKey.trim() });
    return provider(modelId);
  },
};
