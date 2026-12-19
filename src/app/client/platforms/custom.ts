"use client";

import { useAccessStore } from "@/app/store";
import type { CustomProvider } from "@/features/authentication/store/access";
import { ClaudeApi } from "./anthropic";
import { GeminiProApi } from "./google";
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

/** Slugifies a provider name into a unique id not present in `taken` */
export function slugifyProviderId(name: string, taken: string[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "gateway";
  let id = base;
  let i = 2;
  while (taken.includes(id)) {
    id = `${base}-${i++}`;
  }
  return id;
}

const IMPORT_FORMATS = new Set(["openai", "anthropic", "gemini"]);

/**
 * Parses exported/imported gateway JSON (single object or array) into
 * CustomProvider entries. Accepts common field aliases (base_url,
 * endpoint, api_key) and both array and comma-string model lists.
 * Entries without a usable baseUrl are skipped. Throws on invalid JSON.
 */
export function parseCustomProvidersImport(
  raw: string,
  takenIds: string[] = [],
): CustomProvider[] {
  const data: unknown = JSON.parse(raw);
  const items = Array.isArray(data) ? data : [data];
  const result: CustomProvider[] = [];
  const taken = [...takenIds];

  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;

    const baseUrl = String(
      record.baseUrl ?? record.base_url ?? record.endpoint ?? "",
    ).trim();
    if (!baseUrl) continue;

    const name =
      String(record.name ?? record.title ?? "").trim() ||
      baseUrl.replace(/^https?:\/\//, "").split("/")[0];

    const formatRaw = record.format;
    const format = IMPORT_FORMATS.has(String(formatRaw))
      ? (formatRaw as CustomProvider["format"])
      : undefined;

    const modelsRaw = record.models;
    const models = (
      Array.isArray(modelsRaw)
        ? modelsRaw.map(String)
        : typeof modelsRaw === "string"
          ? modelsRaw.split(",")
          : []
    )
      .map((m) => m.trim())
      .filter(Boolean);

    const providedId = String(record.id ?? "").trim();
    const id =
      providedId && !taken.includes(providedId)
        ? providedId
        : slugifyProviderId(name, taken);
    taken.push(id);

    result.push({
      id,
      name,
      baseUrl,
      apiKey: String(record.apiKey ?? record.api_key ?? "").trim(),
      format,
      models,
    });
  }

  return result;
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

/**
 * GeminiProApi variant for a user-defined Gemini-format gateway
 * (e.g. LiteLLM proxy, Gemini-compatible relays). Calls the gateway
 * directly from the browser with Bearer auth — no server proxy.
 * Enter the API root URL (e.g. https://generativelanguage.googleapis.com);
 * chat requests append v1beta/models/{model}:streamGenerateContent.
 */
class CustomGeminiGatewayApi extends GeminiProApi {
  constructor(private gateway: CustomProvider) {
    super();
  }

  path(path: string, shouldStream = false): string {
    let chatPath = `${normalizeBaseUrl(this.gateway.baseUrl)}/${path}`;
    if (shouldStream) {
      chatPath += chatPath.includes("?") ? "&alt=sse" : "?alt=sse";
    }
    return chatPath;
  }

  getChatHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    const apiKey = this.gateway.apiKey.trim();
    if (apiKey) {
      headers["Authorization"] = `Bearer ${apiKey}`;
      // Google AI Studio keys authenticate via x-goog-api-key; proxies
      // generally accept either, so send both
      headers["x-goog-api-key"] = apiKey;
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
 * "openai" (default, chat-completions), "anthropic" (messages API),
 * or "gemini" (generateContent API).
 */
export function createCustomGatewayApi(gateway: CustomProvider) {
  if (gateway.format === "anthropic") {
    return new CustomAnthropicGatewayApi(gateway);
  }
  if (gateway.format === "gemini") {
    return new CustomGeminiGatewayApi(gateway);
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
