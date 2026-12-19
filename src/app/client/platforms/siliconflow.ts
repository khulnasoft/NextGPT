"use client";

import { ApiPath, SILICONFLOW_BASE_URL, SiliconFlow } from "@/constants";
import {
  assistantAwarePreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

export interface SiliconFlowListModelResponse {
  object: string;
  data: Array<{
    id: string;
    object: string;
    root: string;
  }>;
}

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.SiliconFlow,
  defaultBaseUrl: SILICONFLOW_BASE_URL,
  customUrl: (s) => s.siliconflowUrl,
  chatPath: SiliconFlow.ChatPath,
  useThinkStream: true,
  name: "siliconflow",
  prepareMessage: assistantAwarePreparer,
  listModelsPath: SiliconFlow.ListModelPath,
  providerInfo: {
    id: "siliconflow",
    providerName: "SiliconFlow",
    providerType: "siliconflow",
    sorted: 14,
  },
};

export class SiliconflowApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
