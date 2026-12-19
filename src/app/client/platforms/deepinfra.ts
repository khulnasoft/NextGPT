"use client";

import { ApiPath, DEEPINFRA_BASE_URL, DeepInfra } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.DeepInfra,
  defaultBaseUrl: DEEPINFRA_BASE_URL,
  customUrl: (s) => s.deepinfraUrl,
  chatPath: DeepInfra.ChatPath,
  useThinkStream: false,
  name: "deepinfra",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: DeepInfra.ListModelPath,
  providerInfo: {
    id: "deepinfra",
    providerName: "DeepInfra",
    providerType: "deepinfra",
    sorted: 21,
  },
};

export class DeepInfraApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
