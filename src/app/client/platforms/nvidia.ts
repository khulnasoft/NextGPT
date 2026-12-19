"use client";

import { ApiPath, NVIDIA_BASE_URL, Nvidia } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Nvidia,
  defaultBaseUrl: NVIDIA_BASE_URL,
  customUrl: (s) => s.nvidiaUrl,
  chatPath: Nvidia.ChatPath,
  useThinkStream: false,
  name: "nvidia",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: Nvidia.ListModelPath,
  providerInfo: {
    id: "nvidia",
    providerName: "NVIDIA NIM",
    providerType: "nvidia",
    sorted: 26,
  },
};

export class NvidiaApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
