"use client";

import { ApiPath } from "@/constants";
import { useAccessStore, useAppConfig, useChatStore } from "@/app/store";
import type { ModelConfig } from "@/features/settings/store/config";

import {
  ChatOptions,
  getHeaders,
  LLMApi,
  LLMModel,
  MultimodalContent,
  SpeechOptions,
} from "../api";
import Locale from "@/i18n/locales";
import {
  EventStreamContentType,
  fetchEventSource,
} from "@fortaine/fetch-event-source";
import { prettyObject } from "@/app/utils/format";
import { getClientConfig } from "@/config/client";
import { getTimeoutMSByModel } from "@/app/utils";
import { fetch } from "@/app/utils/stream";

type AccessStoreState = ReturnType<typeof useAccessStore.getState>;

/** Provider-specific wire message produced by prepareMessages */
export interface EventSourceWireMessage {
  role: string;
  content: unknown;
}

/** Merged model config; providerName arrives as a plain string from LLMConfig */
export type EventSourceModelConfig = Omit<
  ModelConfig,
  "model" | "providerName"
> & {
  model: string;
  providerName?: string;
};

export interface EventSourceChatContext {
  model: string;
  modelConfig: EventSourceModelConfig;
  messages: EventSourceWireMessage[];
  stream: boolean;
}

export interface EventSourceCompatibleConfig {
  /** Proxy route path, e.g. ApiPath.Iflytek */
  apiPath?: ApiPath;
  /** Native base URL used in app (Tauri) mode */
  defaultBaseUrl: string;
  /** Reads the user-configured custom endpoint URL from the access store */
  customUrl: (s: AccessStoreState) => string;
  /** Static chat path appended via path(); omitted → base URL only (tencent) */
  chatPath?: string;
  /** Resolve the final request URL (may be async, e.g. token fetch) */
  resolveUrl?: (
    model: string,
    api: EventSourceCompatibleApi,
  ) => string | Promise<string>;
  /** Request timeout; defaults to getTimeoutMSByModel */
  getTimeoutMs?: (model: string) => number;
  /** Convert ChatOptions.messages into provider-specific wire messages */
  prepareMessages(options: ChatOptions): EventSourceWireMessage[];
  /** Build the JSON request payload */
  buildPayload(ctx: EventSourceChatContext): unknown;
  /** Extract the streamed text delta from one parsed SSE JSON payload */
  extractStreamDelta(json: unknown): string | undefined;
  /** Extract the final message from a non-stream JSON response */
  extractMessage(res: unknown): string | MultimodalContent[];
  /**
   * Error handling on stream open failure:
   * - "callback" (iflytek): report via options.onError
   * - "response-text" (baidu/tencent, default): render error text as the reply
   */
  streamErrorMode?: "callback" | "response-text";
  /** Treat an empty completed stream as an error (baidu/tencent) */
  emptyResponseError?: boolean;
  /** Report SSE JSON parse failures via options.onError (iflytek) */
  reportParseErrors?: boolean;
  /** Check res.ok on the non-stream path (baidu) */
  checkNonStreamStatus?: boolean;
  /** Label used in console logs */
  name: string;
}

/**
 * Shared base for providers that stream via fetchEventSource +
 * requestAnimationFrame text animation (iflytek, baidu, tencent).
 */
export class EventSourceCompatibleApi implements LLMApi {
  constructor(private config: EventSourceCompatibleConfig) {}

  path(path: string = ""): string {
    const accessStore = useAccessStore.getState();

    let baseUrl = "";

    if (accessStore.useCustomConfig) {
      baseUrl = this.config.customUrl(accessStore);
    }

    if (baseUrl.length === 0) {
      const isApp = !!getClientConfig()?.isApp;
      baseUrl = isApp
        ? this.config.defaultBaseUrl
        : (this.config.apiPath ?? "");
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

    return path ? [baseUrl, path].join("/") : baseUrl;
  }

  extractMessage(res: unknown): string | MultimodalContent[] {
    return this.config.extractMessage(res);
  }

  speech(_options: SpeechOptions): Promise<ArrayBuffer> {
    throw new Error("Method not implemented.");
  }

  async usage() {
    return {
      used: 0,
      total: 0,
    };
  }

  async models(): Promise<LLMModel[]> {
    return [];
  }

  async chat(options: ChatOptions) {
    const config = this.config;
    const messages = config.prepareMessages(options);

    const modelConfig = {
      ...useAppConfig.getState().modelConfig,
      ...useChatStore.getState().currentSession().mask.modelConfig,
      ...{
        model: options.config.model,
        providerName: options.config.providerName,
      },
    };

    const requestPayload = config.buildPayload({
      model: options.config.model,
      modelConfig,
      messages,
      stream: !!options.config.stream,
    });

    console.log(`[Request] ${config.name} payload: `, requestPayload);

    const shouldStream = !!options.config.stream;
    const controller = new AbortController();
    options.onController?.(controller);

    try {
      const chatPath = config.resolveUrl
        ? await config.resolveUrl(options.config.model, this)
        : this.path(config.chatPath);
      const chatPayload = {
        method: "POST",
        body: JSON.stringify(requestPayload),
        signal: controller.signal,
        headers: getHeaders(),
      };

      const requestTimeoutId = setTimeout(
        () => controller.abort(),
        config.getTimeoutMs?.(options.config.model) ??
          getTimeoutMSByModel(options.config.model),
      );

      if (shouldStream) {
        let responseText = "";
        let remainText = "";
        let finished = false;
        let responseRes: Response;

        // Animate response text to make it look smooth
        function animateResponseText() {
          if (finished || controller.signal.aborted) {
            responseText += remainText;
            console.log("[Response Animation] finished");
            if (config.emptyResponseError && responseText?.length === 0) {
              options.onError?.(new Error("empty response from server"));
            }
            return;
          }

          if (remainText.length > 0) {
            const fetchCount = Math.max(
              1,
              Math.round(remainText.length / 60),
            );
            const fetchText = remainText.slice(0, fetchCount);
            responseText += fetchText;
            remainText = remainText.slice(fetchCount);
            options.onUpdate?.(responseText, fetchText);
          }

          requestAnimationFrame(animateResponseText);
        }

        // Start animation
        animateResponseText();

        const finish = () => {
          if (!finished) {
            finished = true;
            options.onFinish(responseText + remainText, responseRes);
          }
        };

        controller.signal.onabort = finish;

        fetchEventSource(chatPath, {
          fetch,
          ...chatPayload,
          async onopen(res) {
            clearTimeout(requestTimeoutId);
            const contentType = res.headers.get("content-type");
            console.log(
              `[${config.name}] request response content type: `,
              contentType,
            );
            responseRes = res;
            if (contentType?.startsWith("text/plain")) {
              responseText = await res.clone().text();
              return finish();
            }

            // Handle different error scenarios
            if (
              !res.ok ||
              !res.headers
                .get("content-type")
                ?.startsWith(EventStreamContentType) ||
              res.status !== 200
            ) {
              let extraInfo = await res.clone().text();
              try {
                const resJson = await res.clone().json();
                extraInfo = prettyObject(resJson);
              } catch {}

              if (config.streamErrorMode === "callback") {
                if (res.status === 401) {
                  extraInfo = Locale.Error.Unauthorized;
                }
                options.onError?.(
                  new Error(
                    `Request failed with status ${res.status}: ${extraInfo}`,
                  ),
                );
                return finish();
              }

              const responseTexts = [responseText];
              if (res.status === 401) {
                responseTexts.push(Locale.Error.Unauthorized);
              }
              if (extraInfo) {
                responseTexts.push(extraInfo);
              }
              responseText = responseTexts.join("\n\n");
              return finish();
            }
          },
          onmessage(msg) {
            if (msg.data === "[DONE]" || finished) {
              return finish();
            }
            const text = msg.data;
            try {
              const json = JSON.parse(text);
              const delta = config.extractStreamDelta(json);
              if (delta) {
                remainText += delta;
              }
            } catch (e) {
              console.error("[Request] parse error", text);
              if (config.reportParseErrors) {
                options.onError?.(
                  new Error(`Failed to parse response: ${text}`),
                );
              }
            }
          },
          onclose() {
            finish();
          },
          onerror(e) {
            options.onError?.(e);
            throw e;
          },
          openWhenHidden: true,
        });
      } else {
        const res = await fetch(chatPath, chatPayload);
        clearTimeout(requestTimeoutId);

        if (config.checkNonStreamStatus && !res.ok) {
          const errorText = await res.text();
          options.onError?.(
            new Error(
              `Request failed with status ${res.status}: ${errorText}`,
            ),
          );
          return;
        }

        const resJson = await res.json();
        const message = config.extractMessage(resJson);
        options.onFinish(message, res);
      }
    } catch (e) {
      console.log("[Request] failed to make a chat request", e);
      options.onError?.(e as Error);
    }
  }
}
