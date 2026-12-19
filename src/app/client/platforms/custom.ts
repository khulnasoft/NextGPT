"use client";

import { useAccessStore } from "@/app/store";
import type { CustomProvider } from "@/features/authentication/store/access";
import { ClaudeApi } from "./anthropic";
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
 * ClaudeApi variant for a user-defined Anthropic-format gateway
 * (e.g. LiteLLM proxy, claude-code-router). Calls the gateway directly
 * from the browser with `x-api-key` auth — no server proxy involved.
 */
class CustomAnthropicGatewayApi extends ClaudeApi {
  constructor(private gateway: CustomProvider) {
    super();
  }

  path(path: string): string {
    return `${normalizeBaseUrl(this.gateway.baseUrl)}/${path}`;
  }

  getChatHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      "anthropic-version":
        useAccessStore.getState().anthropicApiVersion || "2023-06-01",
    };
    const apiKey = this.gateway.apiKey.trim();
    if (apiKey) {
      headers["x-api-key"] = apiKey;
    }
    return headers;
  }
}

function providerInfo(gateway: CustomProvider) {
  return {
    id: gateway.id,
    providerName: gateway.name,
    providerType: "custom",
    sorted: 100,
  };
}

/**
 * LLMApi for a user-defined gateway. Requests go directly from the
 * browser to the gateway base URL (same pattern as useCustomConfig);
 * no server proxy is involved. `format` selects the wire protocol:
 * "openai" (default, chat-completions) or "anthropic" (messages API).
 */
export function createCustomGatewayApi(gateway: CustomProvider) {
  if (gateway.format === "anthropic") {
    return new CustomAnthropicGatewayApi(gateway);
  }

  const config: OpenAICompatibleConfig = {
    defaultBaseUrl: "",
    customUrl: () => "",
    baseUrl: () => normalizeBaseUrl(gateway.baseUrl),
    chatPath: "chat/completions",
    useThinkStream: false,
    name: `custom:${gateway.id}`,
    prepareMessage: assistantAwareVisionPreparer,
    listModelsPath: "models",
    providerInfo: providerInfo(gateway),
  };
  return new OpenAICompatibleApi(config);
}
