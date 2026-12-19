"use client";
import { ApiPath, ByteDance, BYTEDANCE_BASE_URL } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.ByteDance,
  defaultBaseUrl: BYTEDANCE_BASE_URL,
  customUrl: (s) => s.bytedanceUrl,
  chatPath: ByteDance.ChatPath,
  useThinkStream: true,
  name: "bytedance",
  prepareMessage: assistantAwareVisionPreparer,
};

export class DoubaoApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
export { ByteDance };
