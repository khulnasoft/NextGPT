"use client";

import { ApiPath, SAMBANOVA_BASE_URL, SambaNova } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.SambaNova,
  defaultBaseUrl: SAMBANOVA_BASE_URL,
  customUrl: (s) => s.sambanovaUrl,
  chatPath: SambaNova.ChatPath,
  useThinkStream: false,
  name: "sambanova",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: SambaNova.ListModelPath,
  providerInfo: {
    id: "sambanova",
    providerName: "SambaNova",
    providerType: "sambanova",
    sorted: 25,
  },
};

export class SambaNovaApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
