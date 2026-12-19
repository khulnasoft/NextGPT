"use client";

import { useAccessStore } from "@/app/store";
import type { CustomProvider } from "@/features/authentication/store/access";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

/**
 * Finds a user-defined gateway by provider name (display name or id,
 * case-insensitive). Returns undefined for built-in providers.
 */
export function findCustomProvider(
  providerName: string | undefined,
): CustomProvider | undefined {
  if (!providerName) return undefined;
  const name = providerName.toLowerCase();
  return useAccessStore
    .getState()
    .customProviders?.find(
      (p) => p.name.toLowerCase() === name || p.id.toLowerCase() === name,
    );
}

export function normalizeBaseUrl(raw: string): string {
  const url = raw.trim().replace(/\/+$/, "");
  if (url.includes("://")) return url;
  const isLocal = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(url);
  return `${isLocal ? "http" : "https"}://${url}`;
}

/**
 * LLMApi for a user-defined OpenAI-compatible gateway. Requests go
 * directly from the browser to the gateway base URL (same pattern as
 * useCustomConfig); no server proxy is involved.
 */
export function createCustomGatewayApi(gateway: CustomProvider) {
  const config: OpenAICompatibleConfig = {
    defaultBaseUrl: "",
    customUrl: () => "",
    baseUrl: () => normalizeBaseUrl(gateway.baseUrl),
    chatPath: "chat/completions",
    useThinkStream: false,
    name: `custom:${gateway.id}`,
    prepareMessage: assistantAwareVisionPreparer,
    listModelsPath: "models",
    providerInfo: {
      id: gateway.id,
      providerName: gateway.name,
      providerType: "custom",
      sorted: 100,
    },
  };
  return new OpenAICompatibleApi(config);
}
