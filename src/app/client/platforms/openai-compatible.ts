"use client";

import { ApiPath } from "@/constants";
import {
  useAccessStore,
  useAppConfig,
  useChatStore,
  ChatMessageTool,
  usePluginStore,
} from "@/app/store";
import {
  getMessageTextContent,
  getMessageTextContentWithoutThinking,
  getTimeoutMSByModel,
  isVisionModel,
} from "@/app/utils";
import {
  preProcessImageContent,
  stream,
  streamWithThink,
  ToolCallMessage,
  ToolCallResult,
} from "@/app/utils/chat";
import { fetch } from "@/app/utils/stream";
import { getClientConfig } from "@/config/client";
import {
  ChatOptions,
  ChatCompletionResponse,
  getHeaders,
  LLMApi,
  LLMModel,
  RequestMessage,
} from "../api";
import { RequestPayload } from "./openai";

export interface OpenAICompatibleListModelsResponse {
  data?: Array<{ id: string }> | null;
}

export interface OpenAICompatibleProviderInfo {
  id: string;
  providerName: string;
  providerType: string;
  sorted: number;
}

export type OpenAIMessagePreparer = (
  message: RequestMessage,
  visionModel: boolean,
) => RequestMessage["content"] | Promise<RequestMessage["content"]>;

export interface OpenAICompatibleConfig {
  /** Proxy route path, e.g. ApiPath.DeepSeek */
  apiPath?: ApiPath;
  /** Native base URL used in app (Tauri) mode */
  defaultBaseUrl: string;
  /** Reads the user-configured custom endpoint URL from the access store */
  customUrl: (
    s: ReturnType<typeof useAccessStore.getState>,
  ) => string;
  /**
   * When set, resolves the request base URL directly (e.g. user-defined
   * gateways) and takes precedence over customUrl/apiPath/defaultBaseUrl.
   */
  baseUrl?: (s: ReturnType<typeof useAccessStore.getState>) => string;
  /** Chat completions path appended to the base URL */
  chatPath: string;
  /** Use streamWithThink (reasoning_content) instead of plain stream */
  useThinkStream?: boolean;
  /** Request timeout; defaults to getTimeoutMSByModel */
  getTimeoutMs?: (model: string) => number;
  /** Per-message content extractor; defaults to getMessageTextContent */
  prepareMessage?: OpenAIMessagePreparer;
  /** Optional post-processing of the prepared message list */
  filterMessages?: (
    messages: ChatOptions["messages"],
  ) => ChatOptions["messages"];
  /** When set, models() fetches this path (GET) and maps data[].id */
  listModelsPath?: string;
  /** Provider identity stamped onto dynamically listed models */
  providerInfo?: OpenAICompatibleProviderInfo;
  /** Label used in console logs */
  name?: string;
}

/** Assistant messages drop thinking blocks; other roles go through image preprocessing. */
export const assistantAwarePreparer: OpenAIMessagePreparer = (
  v,
  visionModel,
) => {
  if (v.role === "assistant") {
    return getMessageTextContentWithoutThinking(v);
  }
  return visionModel
    ? preProcessImageContent(v.content)
    : getMessageTextContent(v);
};

/** Same as assistantAwarePreparer but always preprocesses images for non-assistant roles. */
export const assistantAwareVisionPreparer: OpenAIMessagePreparer = async (
  v,
) => {
  if (v.role === "assistant") {
    return getMessageTextContentWithoutThinking(v);
  }
  return preProcessImageContent(v.content);
};

/** Every message goes through image preprocessing. */
export const visionPreparer: OpenAIMessagePreparer = (v) =>
  preProcessImageContent(v.content);

/** Assistant messages drop thinking blocks; other roles are plain text (no vision). */
export const assistantTextPreparer: OpenAIMessagePreparer = (v) => {
  if (v.role === "assistant") {
    return getMessageTextContentWithoutThinking(v);
  }
  return getMessageTextContent(v);
};

function collectToolCalls(text: string, runTools: ChatMessageTool[]) {
  const json = JSON.parse(text);
  const choices = json.choices as Array<{
    delta: {
      content: string;
      tool_calls: ChatMessageTool[];
    };
  }>;
  const tool_calls = choices[0]?.delta?.tool_calls;
  if (tool_calls?.length > 0) {
    const index = tool_calls[0]?.index;
    const id = tool_calls[0]?.id;
    const args = tool_calls[0]?.function?.arguments;
    if (id) {
      runTools.push({
        id,
        type: tool_calls[0]?.type,
        function: {
          name: tool_calls[0]?.function?.name as string,
          arguments: args,
        },
      });
    } else {
      // @ts-ignore
      runTools[index]["function"]["arguments"] += args;
    }
  }
  return choices;
}

function parseThinkSSE(text: string, runTools: ChatMessageTool[]) {
  const json = JSON.parse(text);
  const choices = json.choices as Array<{
    delta: {
      content: string | null;
      tool_calls: ChatMessageTool[];
      reasoning_content: string | null;
    };
  }>;
  const tool_calls = choices[0]?.delta?.tool_calls;
  if (tool_calls?.length > 0) {
    const index = tool_calls[0]?.index;
    const id = tool_calls[0]?.id;
    const args = tool_calls[0]?.function?.arguments;
    if (id) {
      runTools.push({
        id,
        type: tool_calls[0]?.type,
        function: {
          name: tool_calls[0]?.function?.name as string,
          arguments: args,
        },
      });
    } else {
      // @ts-ignore
      runTools[index]["function"]["arguments"] += args;
    }
  }
  const reasoning = choices[0]?.delta?.reasoning_content;
  const content = choices[0]?.delta?.content;

  if (
    (!reasoning || reasoning.length === 0) &&
    (!content || content.length === 0)
  ) {
    return {
      isThinking: false,
      content: "",
    };
  }

  if (reasoning && reasoning.length > 0) {
    return {
      isThinking: true,
      content: reasoning,
    };
  } else if (content && content.length > 0) {
    return {
      isThinking: false,
      content: content,
    };
  }

  return {
    isThinking: false,
    content: "",
  };
}

function parsePlainSSE(text: string, runTools: ChatMessageTool[]) {
  const choices = collectToolCalls(text, runTools);
  return choices[0]?.delta?.content;
}

function appendToolMessages(
  requestPayload: RequestPayload,
  toolCallMessage: ToolCallMessage,
  toolCallResult: ToolCallResult[],
) {
  requestPayload?.messages?.splice(
    requestPayload?.messages?.length ?? 0,
    0,
    toolCallMessage,
    ...toolCallResult,
  );
}

export class OpenAICompatibleApi implements LLMApi {
  constructor(private config: OpenAICompatibleConfig) {}

  path(path: string): string {
    const accessStore = useAccessStore.getState();

    let baseUrl = "";

    if (this.config.baseUrl) {
      baseUrl = this.config.baseUrl(accessStore);
    } else {
      if (accessStore.useCustomConfig) {
        baseUrl = this.config.customUrl(accessStore);
      }

      if (baseUrl.length === 0) {
        const isApp = !!getClientConfig()?.isApp;
        baseUrl = isApp
          ? this.config.defaultBaseUrl
          : (this.config.apiPath ?? "");
      }
    }

    if (baseUrl.endsWith("/")) {
      baseUrl = baseUrl.slice(0, baseUrl.length - 1);
    }
    if (
      !baseUrl.startsWith("http") &&
      !(this.config.apiPath && baseUrl.startsWith(this.config.apiPath))
    ) {
      baseUrl = "https://" + baseUrl;
    }

    console.log("[Proxy Endpoint] ", baseUrl, path);

    return [baseUrl, path].join("/");
  }

  extractMessage(res: ChatCompletionResponse) {
    return res.choices?.at(0)?.message?.content ?? "";
  }

  speech(): Promise<ArrayBuffer> {
    throw new Error("Method not implemented.");
  }

  async usage() {
    return {
      used: 0,
      total: 0,
    };
  }

  async models(): Promise<LLMModel[]> {
    if (!this.config.listModelsPath || !this.config.providerInfo) {
      return [];
    }

    const res = await fetch(this.path(this.config.listModelsPath), {
      method: "GET",
      headers: {
        ...getHeaders(),
      },
    });

    const resJson =
      (await res.json()) as OpenAICompatibleListModelsResponse;
    const chatModels = resJson.data;
    console.log("[Models]", chatModels);

    if (!chatModels) {
      return [];
    }

    let seq = 1000; // 同 Constant.ts 中的排序保持一致
    return chatModels.map((m) => ({
      name: m.id,
      available: true,
      sorted: seq++,
      provider: this.config.providerInfo!,
    }));
  }

  async chat(options: ChatOptions) {
    const visionModel = isVisionModel(options.config.model);
    const messages: ChatOptions["messages"] = [];
    for (const v of options.messages) {
      const prepare = this.config.prepareMessage ?? getMessageTextContent;
      const content = await prepare(v, visionModel);
      messages.push({ role: v.role, content });
    }
    const filteredMessages = this.config.filterMessages
      ? this.config.filterMessages(messages)
      : messages;

    const modelConfig = {
      ...useAppConfig.getState().modelConfig,
      ...useChatStore.getState().currentSession().mask.modelConfig,
      ...{
        model: options.config.model,
        providerName: options.config.providerName,
      },
    };

    const requestPayload: RequestPayload = {
      messages: filteredMessages,
      stream: options.config.stream,
      model: modelConfig.model,
      temperature: modelConfig.temperature,
      presence_penalty: modelConfig.presence_penalty,
      frequency_penalty: modelConfig.frequency_penalty,
      top_p: modelConfig.top_p,
      // max_tokens: Math.max(modelConfig.max_tokens, 1024),
      // Please do not ask me why not send max_tokens, no reason, this param is just shit, I dont want to explain anymore.
    };

    console.log(
      `[Request] ${this.config.name ?? "openai-compatible"} payload: `,
      requestPayload,
    );

    const shouldStream = !!options.config.stream;
    const controller = new AbortController();
    options.onController?.(controller);

    try {
      const chatPath = this.path(this.config.chatPath);
      const chatPayload = {
        method: "POST",
        body: JSON.stringify(requestPayload),
        signal: controller.signal,
        headers: getHeaders(),
      };

      // make a fetch request
      const requestTimeoutId = setTimeout(
        () => controller.abort(),
        this.config.getTimeoutMs?.(options.config.model) ??
          getTimeoutMSByModel(options.config.model),
      );

      if (shouldStream) {
        const [tools, funcs] = usePluginStore
          .getState()
          .getAsTools(
            useChatStore.getState().currentSession().mask?.plugin || [],
          );
        // processToolMessage, include tool_calls message and tool call results
        if (this.config.useThinkStream) {
          return streamWithThink(
            chatPath,
            requestPayload,
            getHeaders(),
            tools,
            funcs,
            controller,
            // parseSSE
            parseThinkSSE,
            appendToolMessages,
            options,
          );
        }
        return stream(
          chatPath,
          requestPayload,
          getHeaders(),
          tools,
          funcs,
          controller,
          // parseSSE
          parsePlainSSE,
          appendToolMessages,
          options,
        );
      } else {
        const res = await fetch(chatPath, chatPayload);
        clearTimeout(requestTimeoutId);

        const resJson = await res.json();
        const message = this.extractMessage(resJson);
        options.onFinish(message, res);
      }
    } catch (e) {
      console.log("[Request] failed to make a chat request", e);
      options.onError?.(e as Error);
    }
  }
}

