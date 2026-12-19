"use client";

import { ApiPath, TENCENT_BASE_URL } from "@/constants";
import {
  getMessageTextContent,
  isVisionModel,
} from "@/app/utils";
import mapKeys from "lodash-es/mapKeys";
import mapValues from "lodash-es/mapValues";
import isArray from "lodash-es/isArray";
import isObject from "lodash-es/isObject";
import { EventSourceCompatibleApi } from "./event-source";
import type { MultimodalContent, TencentChatResponse } from "../api";

interface TencentRequestPayload {
  Messages: {
    Role: string;
    Content: string | MultimodalContent[];
  }[];
  Stream?: boolean;
  Model: string;
  Temperature: number;
  TopP: number;
}

function capitalizeKeys(obj: unknown): unknown {
  if (isArray(obj)) {
    return obj.map(capitalizeKeys);
  } else if (isObject(obj)) {
    return mapValues(
      mapKeys(obj as Record<string, unknown>, (_value, key) =>
        key.replace(/(^|_)(\w)/g, (_m, $1, $2) => $2.toUpperCase()),
      ),
      capitalizeKeys,
    );
  } else {
    return obj;
  }
}

export class HunyuanApi extends EventSourceCompatibleApi {
  constructor() {
    super({
      apiPath: ApiPath.Tencent,
      defaultBaseUrl: TENCENT_BASE_URL,
      customUrl: (s) => s.tencentUrl,
      name: "Tencent",
      emptyResponseError: true,
      prepareMessages(options) {
        const visionModel = isVisionModel(options.config.model);
        return options.messages.map((v, index) => ({
          // "Messages 中 system 角色必须位于列表的最开始"
          role: index !== 0 && v.role === "system" ? "user" : v.role,
          content: visionModel ? v.content : getMessageTextContent(v),
        }));
      },
      buildPayload({ modelConfig, messages, stream }) {
        return capitalizeKeys({
          model: modelConfig.model,
          messages,
          temperature: modelConfig.temperature,
          top_p: modelConfig.top_p,
          stream,
        }) as TencentRequestPayload;
      },
      extractStreamDelta(json) {
        const choices = (json as { Choices: unknown[] }).Choices as Array<{
          Delta?: { Content?: string };
        }>;
        return choices[0]?.Delta?.Content ?? undefined;
      },
      extractMessage(res) {
        return (
          (res as TencentChatResponse).Choices?.at(0)?.Message?.Content ?? ""
        );
      },
    });
  }
}
