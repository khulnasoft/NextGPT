"use client";

import { ApiPath, MISTRAL_BASE_URL, Mistral } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Mistral,
  defaultBaseUrl: MISTRAL_BASE_URL,
  customUrl: (s) => s.mistralUrl,
  chatPath: Mistral.ChatPath,
  useThinkStream: false,
  name: "mistral",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: Mistral.ListModelPath,
  providerInfo: {
    id: "mistral",
    providerName: "Mistral AI",
    providerType: "mistral",
    sorted: 22,
  },
};

export class MistralApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
