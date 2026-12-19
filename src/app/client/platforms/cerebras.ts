"use client";

import { ApiPath, CEREBRAS_BASE_URL, Cerebras } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Cerebras,
  defaultBaseUrl: CEREBRAS_BASE_URL,
  customUrl: (s) => s.cerebrasUrl,
  chatPath: Cerebras.ChatPath,
  useThinkStream: false,
  name: "cerebras",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: Cerebras.ListModelPath,
  providerInfo: {
    id: "cerebras",
    providerName: "Cerebras",
    providerType: "cerebras",
    sorted: 24,
  },
};

export class CerebrasApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
