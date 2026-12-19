"use client";
// azure and openai, using same models. so using same LLMApi.
import { ApiPath, DEEPSEEK_BASE_URL, DeepSeek } from "@/constants";
import { ChatOptions } from "../api";
import {
  assistantTextPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

// 检测并修复消息顺序，确保除system外的第一个消息是user
function ensureFirstUserMessage(
  messages: ChatOptions["messages"],
): ChatOptions["messages"] {
  const filteredMessages: ChatOptions["messages"] = [];
  let hasFoundFirstUser = false;

  for (const msg of messages) {
    if (msg.role === "system") {
      // Keep all system messages
      filteredMessages.push(msg);
    } else if (msg.role === "user") {
      // User message directly added
      filteredMessages.push(msg);
      hasFoundFirstUser = true;
    } else if (hasFoundFirstUser) {
      // After finding the first user message, all subsequent non-system messages are retained.
      filteredMessages.push(msg);
    }
    // If hasFoundFirstUser is false and it is not a system message, it will be skipped.
  }

  return filteredMessages;
}

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.DeepSeek,
  defaultBaseUrl: DEEPSEEK_BASE_URL,
  customUrl: (s) => s.deepseekUrl,
  chatPath: DeepSeek.ChatPath,
  useThinkStream: true,
  name: "deepseek",
  prepareMessage: assistantTextPreparer,
  filterMessages: ensureFirstUserMessage,
};

export class DeepSeekApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
