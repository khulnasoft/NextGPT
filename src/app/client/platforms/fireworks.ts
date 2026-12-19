"use client";

import { ApiPath, FIREWORKS_BASE_URL, Fireworks } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Fireworks,
  defaultBaseUrl: FIREWORKS_BASE_URL,
  customUrl: (s) => s.fireworksUrl,
  chatPath: Fireworks.ChatPath,
  useThinkStream: false,
  name: "fireworks",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: Fireworks.ListModelPath,
  providerInfo: {
    id: "fireworks",
    providerName: "Fireworks AI",
    providerType: "fireworks",
    sorted: 19,
  },
};

export class FireworksApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
