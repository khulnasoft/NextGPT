"use client";
import { ApiPath, MOONSHOT_BASE_URL, Moonshot, REQUEST_TIMEOUT_MS } from "@/constants";
import {
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.Moonshot,
  defaultBaseUrl: MOONSHOT_BASE_URL,
  customUrl: (s) => s.moonshotUrl,
  chatPath: Moonshot.ChatPath,
  name: "moonshot",
  getTimeoutMs: () => REQUEST_TIMEOUT_MS,
};

export class MoonshotApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
