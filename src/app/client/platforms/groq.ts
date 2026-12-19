"use client";

import { ApiPath, GROQ_BASE_URL, Groq } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Groq,
  defaultBaseUrl: GROQ_BASE_URL,
  customUrl: (s) => s.groqUrl,
  chatPath: Groq.ChatPath,
  useThinkStream: false,
  name: "groq",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: Groq.ListModelPath,
  providerInfo: {
    id: "groq",
    providerName: "Groq",
    providerType: "groq",
    sorted: 17,
  },
};

export class GroqApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
