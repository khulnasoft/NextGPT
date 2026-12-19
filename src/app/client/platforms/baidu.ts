"use client";

import { ApiPath, Baidu, BAIDU_BASE_URL } from "@/constants";
import { useAccessStore } from "@/app/store";
import { getAccessToken } from "@/app/utils/baidu";
import { getClientConfig } from "@/config/client";
import { getMessageTextContent } from "@/app/utils";
import { EventSourceCompatibleApi } from "./event-source";
import type { MultimodalContent } from "../api";

interface BaiduRequestPayload {
  messages: {
    role: string;
    content: string | MultimodalContent[];
  }[];
  stream?: boolean;
  model: string;
  temperature: number;
  presence_penalty: number;
  frequency_penalty: number;
  top_p: number;
  max_tokens?: number;
}

export class ErnieApi extends EventSourceCompatibleApi {
  constructor() {
    super({
      apiPath: ApiPath.Baidu,
      defaultBaseUrl: BAIDU_BASE_URL,
      customUrl: (s) => s.baiduUrl,
      name: "Baidu",
      emptyResponseError: true,
      resolveUrl: async (model, api) => {
        let chatPath = api.path(Baidu.ChatPath(model));

        // getAccessToken can not run in browser, because cors error
        if (!!getClientConfig()?.isApp) {
          const accessStore = useAccessStore.getState();
          if (accessStore.useCustomConfig && accessStore.isValidBaidu()) {
            const { access_token } = await getAccessToken(
              accessStore.baiduApiKey,
              accessStore.baiduSecretKey,
            );
            chatPath = `${chatPath}${
              chatPath.includes("?") ? "&" : "?"
            }access_token=${access_token}`;
          }
        }
        return chatPath;
      },
      prepareMessages(options) {
        const messages = options.messages.map((v) => ({
          // "error_code": 336006, "error_msg": "the role of message with even index in the messages must be user or function",
          role: v.role === "system" ? "user" : v.role,
          content: getMessageTextContent(v),
        }));

        // "error_code": 336006, "error_msg": "the length of messages must be an odd number",
        if (messages.length % 2 === 0) {
          if (messages.at(0)?.role === "user") {
            messages.splice(1, 0, {
              role: "assistant",
              content: " ",
            });
          } else {
            messages.unshift({
              role: "user",
              content: " ",
            });
          }
        }
        return messages;
      },
      buildPayload({ modelConfig, messages, stream }) {
        const requestPayload: BaiduRequestPayload = {
          messages: messages as BaiduRequestPayload["messages"],
          stream,
          model: modelConfig.model,
          temperature: modelConfig.temperature,
          presence_penalty: modelConfig.presence_penalty,
          frequency_penalty: modelConfig.frequency_penalty,
          top_p: modelConfig.top_p,
        };
        return requestPayload;
      },
      extractStreamDelta(json) {
        return (json as { result?: string })?.result ?? undefined;
      },
      extractMessage(res) {
        return (res as { result?: string })?.result ?? "";
      },
    });
  }
}
export { Baidu };
