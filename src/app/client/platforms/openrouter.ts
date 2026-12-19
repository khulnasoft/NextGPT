"use client";

import { ApiPath, OPENROUTER_BASE_URL, OpenRouter } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.OpenRouter,
  defaultBaseUrl: OPENROUTER_BASE_URL,
  customUrl: (s) => s.openrouterUrl,
  chatPath: OpenRouter.ChatPath,
  useThinkStream: false,
  name: "openrouter",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: OpenRouter.ListModelPath,
  providerInfo: {
    id: "openrouter",
    providerName: "OpenRouter",
    providerType: "openrouter",
    sorted: 16,
  },
};

export class OpenRouterApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
