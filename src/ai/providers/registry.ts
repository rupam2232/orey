import type { ModelProvider, ProviderId } from "./types";
import { openrouterProvider } from "./openrouter";
import { openaiProvider } from "./openai";
import { anthropicProvider } from "./anthropic";
import { googleProvider } from "./google";
import { xaiProvider } from "./xai";

class ProviderRegistry {
  private providers = new Map<ProviderId, ModelProvider>();

  constructor() {
    this.register(openrouterProvider);
    this.register(openaiProvider);
    this.register(anthropicProvider);
    this.register(googleProvider);
    this.register(xaiProvider);
  }

  register(provider: ModelProvider): void {
    this.providers.set(provider.id, provider);
  }

  get(id: ProviderId): ModelProvider | undefined {
    return this.providers.get(id);
  }

  list(): ModelProvider[] {
    return Array.from(this.providers.values());
  }
}

export const providerRegistry = new ProviderRegistry();
