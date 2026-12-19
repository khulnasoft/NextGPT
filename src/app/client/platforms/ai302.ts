"use client";

import { ApiPath, AI302_BASE_URL, AI302 } from "@/constants";
import {
  assistantAwarePreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

export interface Ai302ListModelResponse {
  object: string;
  data: Array<{
    id: string;
    object: string;
    root: string;
  }>;
}

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Ai302,
  defaultBaseUrl: AI302_BASE_URL,
  customUrl: (s) => s.ai302Url,
  chatPath: AI302.ChatPath,
  useThinkStream: true,
  name: "ai302",
  prepareMessage: assistantAwarePreparer,
  listModelsPath: AI302.ListModelPath,
  providerInfo: {
    id: "ai302",
    providerName: "302.AI",
    providerType: "ai302",
    sorted: 15,
  },
};

export class Ai302Api extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
