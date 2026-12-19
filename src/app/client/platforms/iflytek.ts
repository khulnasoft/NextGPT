"use client";

import {
  ApiPath,
  IFLYTEK_BASE_URL,
  Iflytek,
  REQUEST_TIMEOUT_MS,
} from "@/constants";
import { EventSourceCompatibleApi } from "./event-source";
import { getMessageTextContent } from "@/app/utils";
import type { ChatCompletionResponse } from "../api";

export class SparkApi extends EventSourceCompatibleApi {
  constructor() {
    super({
      apiPath: ApiPath.Iflytek,
      defaultBaseUrl: IFLYTEK_BASE_URL,
      customUrl: (s) => s.iflytekUrl,
      chatPath: Iflytek.ChatPath,
      name: "Spark",
      getTimeoutMs: () => REQUEST_TIMEOUT_MS,
      streamErrorMode: "callback",
      reportParseErrors: true,
      checkNonStreamStatus: true,
      prepareMessages(options) {
        return options.messages.map((v) => ({
          role: v.role,
          content: getMessageTextContent(v),
        }));
      },
      buildPayload({ modelConfig, messages, stream }) {
        return {
          messages,
          stream,
          model: modelConfig.model,
          temperature: modelConfig.temperature,
          presence_penalty: modelConfig.presence_penalty,
          frequency_penalty: modelConfig.frequency_penalty,
          top_p: modelConfig.top_p,
        };
      },
      extractStreamDelta(json) {
        const choices = (json as { choices: unknown[] }).choices as Array<{
          delta?: { content?: string };
        }>;
        return choices[0]?.delta?.content ?? undefined;
      },
      extractMessage(res) {
        return (
          (res as ChatCompletionResponse).choices?.at(0)?.message?.content ??
          ""
        );
      },
    });
  }
}
