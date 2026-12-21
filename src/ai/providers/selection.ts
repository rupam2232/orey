import type { OreyConfig } from "@/lib/config";
import type { ProviderId } from "./types";

export function resolveInitialProvider(
  config: OreyConfig,
  priority: readonly ProviderId[],
): ProviderId | null {
  const configuredProviders = new Set(
    config.providers
      ?.filter((provider) => Boolean(provider.apiKey))
      .map((provider) => provider.providerId),
  );
  const activeProviderId = config.activeProviderId;

  if (
    activeProviderId &&
    priority.includes(activeProviderId) &&
    configuredProviders.has(activeProviderId)
  ) {
    return activeProviderId;
  }

  const mostRecentlyUpdated = config.providers
    ?.filter(
      (provider) =>
        provider.apiKey &&
        provider.model &&
        priority.includes(provider.providerId),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (mostRecentlyUpdated) return mostRecentlyUpdated.providerId;

  return priority.find((id) => configuredProviders.has(id)) ?? null;
}
