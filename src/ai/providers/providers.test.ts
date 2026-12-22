import { afterEach, describe, expect, it } from "bun:test";
import { providerRegistry } from "./registry";
import { anthropicProvider } from "./anthropic";
import { googleProvider } from "./google";
import { openaiProvider } from "./openai";
import { resolveInitialProvider } from "./selection";
import { xaiProvider } from "./xai";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockJsonResponses(responses: unknown[]) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = Object.assign(
    async (
      input: Parameters<typeof fetch>[0],
      init?: Parameters<typeof fetch>[1],
    ) => {
      calls.push({ url: String(input), init });
      const body = responses.shift();
      return new Response(JSON.stringify(body), { status: 200 });
    },
    { preconnect: originalFetch.preconnect },
  );
  return calls;
}

describe("model providers", () => {
  it("registers all supported providers", () => {
    expect(providerRegistry.list().map((provider) => provider.id)).toEqual([
      "openrouter",
      "openai",
      "anthropic",
      "google",
      "xai",
    ]);
  });

  it("restores the active provider and migrates older configs by latest model update", () => {
    const config = {
      activeProviderId: "google" as const,
      providers: [
        {
          providerId: "openrouter" as const,
          apiKey: "openrouter-key",
          model: "openrouter/free",
          updatedAt: "2025-01-01T00:00:00.000Z",
        },
        {
          providerId: "google" as const,
          apiKey: "google-key",
          model: "gemini-flash",
          updatedAt: "2025-02-01T00:00:00.000Z",
        },
      ],
    };
    const priority = ["openrouter", "google"] as const;

    expect(resolveInitialProvider(config, priority)).toBe("google");
    expect(
      resolveInitialProvider({ providers: config.providers }, priority),
    ).toBe("google");
    const configWithoutGoogleKey = {
      ...config,
      activeProviderId: "google" as const,
      providers: [config.providers[0]!],
    };
    expect(
      resolveInitialProvider(configWithoutGoogleKey, priority),
    ).toBe("openrouter");
    expect(
      resolveInitialProvider(
        {
          providers: config.providers.map(({ model: _model, ...provider }) => ({
            ...provider,
            updatedAt: "",
          })),
        },
        priority,
      ),
    ).toBe("openrouter");
  });

  it("loads OpenAI models using bearer authentication", async () => {
    const calls = mockJsonResponses([
      { data: [{ id: "gpt-z" }, { id: "gpt-a" }, { id: "" }] },
    ]);

    const models = await openaiProvider.fetchModels(" test-key ");

    expect(models.map((model) => model.id)).toEqual(["gpt-a", "gpt-z"]);
    expect(calls[0]?.init?.headers).toEqual({
      Authorization: "Bearer test-key",
    });
  });

  it("loads all Anthropic model pages", async () => {
    const calls = mockJsonResponses([
      {
        data: [{ id: "claude-1", display_name: "Claude 1" }],
        has_more: true,
        last_id: "claude-1",
      },
      {
        data: [{ id: "claude-2", display_name: "Claude 2" }],
        has_more: false,
      },
    ]);

    const models = await anthropicProvider.fetchModels("test-key");

    expect(models.map((model) => model.id)).toEqual(["claude-1", "claude-2"]);
    expect(new URL(calls[1]!.url).searchParams.get("after_id")).toBe("claude-1");
    expect(calls[0]?.init?.headers).toEqual({
      "x-api-key": "test-key",
      "anthropic-version": "2023-06-01",
    });
  });

  it("lists only Google models that support content generation", async () => {
    const calls = mockJsonResponses([
      {
        models: [
          {
            name: "models/gemini-flash",
            displayName: "Gemini Flash",
            inputTokenLimit: 1000,
            supportedGenerationMethods: ["generateContent"],
          },
          {
            name: "models/embedding",
            supportedGenerationMethods: ["embedContent"],
          },
        ],
        nextPageToken: "page-2",
      },
      {
        models: [
          {
            name: "models/gemini-pro",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      },
    ]);

    const models = await googleProvider.fetchModels("test-key");

    expect(models.map((model) => model.id)).toEqual([
      "gemini-flash",
      "gemini-pro",
    ]);
    expect(models[0]?.contextLength).toBe(1000);
    expect(new URL(calls[1]!.url).searchParams.get("pageToken")).toBe("page-2");
    expect(calls[0]?.init?.headers).toEqual({
      "x-goog-api-key": "test-key",
    });
  });

  it("loads xAI models using bearer authentication", async () => {
    const calls = mockJsonResponses([{ data: [{ id: "grok-1" }] }]);

    const models = await xaiProvider.fetchModels("test-key");

    expect(models).toEqual([{ id: "grok-1", name: "grok-1" }]);
    expect(calls[0]?.init?.headers).toEqual({
      Authorization: "Bearer test-key",
    });
  });
});
