"use client";
import { ApiPath, XAI_BASE_URL, XAI } from "@/constants";
import {
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
  visionPreparer,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.XAI,
  defaultBaseUrl: XAI_BASE_URL,
  customUrl: (s) => s.xaiUrl,
  chatPath: XAI.ChatPath,
  name: "xai",
  prepareMessage: visionPreparer,
};

export class XAIApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
