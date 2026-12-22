import { createAnthropic } from "@ai-sdk/anthropic";
import type { ModelInfo, ModelProvider } from "./types";
import { fetchProviderJson, sortModels, validateRequiredApiKey } from "./common";

const ANTHROPIC_MODELS_ENDPOINT = "https://api.anthropic.com/v1/models";

type AnthropicModelsResponse = {
  data?: Array<{ id?: string; display_name?: string }>;
  has_more?: boolean;
  last_id?: string | null;
};

export const anthropicProvider: ModelProvider = {
  id: "anthropic",
  name: "Anthropic",
  apiKeyLabel: "Anthropic API key",
  apiKeyPlaceholder: "sk-ant-...",
  supportsManualEntry: true,

  validateApiKey: validateRequiredApiKey,

  async fetchModels(apiKey: string): Promise<ModelInfo[]> {
    const models: ModelInfo[] = [];
    let afterId: string | undefined;

    do {
      const url = new URL(ANTHROPIC_MODELS_ENDPOINT);
      url.searchParams.set("limit", "1000");
      if (afterId) url.searchParams.set("after_id", afterId);

      const data = await fetchProviderJson<AnthropicModelsResponse>(
        "Anthropic",
        url.toString(),
        {
          headers: {
            "x-api-key": apiKey.trim(),
            "anthropic-version": "2023-06-01",
          },
        },
      );
      if (!Array.isArray(data.data)) {
        throw new Error("Anthropic returned an invalid models response");
      }

      for (const model of data.data) {
        const id = model.id?.trim();
        if (id) models.push({ id, name: model.display_name?.trim() || id });
      }

      if (!data.has_more) break;
      if (!data.last_id || data.last_id === afterId) {
        throw new Error("Anthropic returned an invalid models pagination response");
      }
      afterId = data.last_id;
    } while (true);

    return sortModels(models);
  },

  buildModel(modelId: string, apiKey: string) {
    const provider = createAnthropic({ apiKey: apiKey.trim() });
    return provider(modelId);
  },
};
