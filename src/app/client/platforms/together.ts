"use client";

import { ApiPath, TOGETHER_BASE_URL, Together } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Together,
  defaultBaseUrl: TOGETHER_BASE_URL,
  customUrl: (s) => s.togetherUrl,
  chatPath: Together.ChatPath,
  useThinkStream: false,
  name: "together",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: Together.ListModelPath,
  providerInfo: {
    id: "together",
    providerName: "Together AI",
    providerType: "together",
    sorted: 18,
  },
};

export class TogetherApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
