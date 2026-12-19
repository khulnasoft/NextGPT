"use client";

import { ApiPath, NOVITA_BASE_URL, Novita } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Novita,
  defaultBaseUrl: NOVITA_BASE_URL,
  customUrl: (s) => s.novitaUrl,
  chatPath: Novita.ChatPath,
  useThinkStream: false,
  name: "novita",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: Novita.ListModelPath,
  providerInfo: {
    id: "novita",
    providerName: "Novita AI",
    providerType: "novita",
    sorted: 20,
  },
};

export class NovitaApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
