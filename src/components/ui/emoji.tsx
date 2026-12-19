/* eslint-disable @next/next/no-img-element -- renders arbitrary user/generated/remote images (blob:, data:, CDN) that next/image cannot optimize */
import dynamic from "next/dynamic";

import { ModelType } from "../../app/store";

import BotIconDefault from "../../app/icons/nextgpt-bot.svg";
import BotIconGemini from "../../app/icons/llm-icons/gemini.svg";
import BotIconGemma from "../../app/icons/llm-icons/gemma.svg";
import BotIconClaude from "../../app/icons/llm-icons/claude.svg";
import BotIconMeta from "../../app/icons/llm-icons/meta.svg";
import BotIconMistral from "../../app/icons/llm-icons/mistral.svg";
import BotIconDeepseek from "../../app/icons/llm-icons/deepseek.svg";
import BotIconMoonshot from "../../app/icons/llm-icons/moonshot.svg";
import BotIconQwen from "../../app/icons/llm-icons/qwen.svg";
import BotIconWenxin from "../../app/icons/llm-icons/wenxin.svg";
import BotIconGrok from "../../app/icons/llm-icons/grok.svg";
import BotIconHunyuan from "../../app/icons/llm-icons/hunyuan.svg";
import BotIconDoubao from "../../app/icons/llm-icons/doubao.svg";
import BotIconChatglm from "../../app/icons/llm-icons/chatglm.svg";

export function getEmojiUrl(unified: string, style: string) {
  // Whoever owns this Content Delivery Network (CDN), I am using your CDN to serve emojis
  // Old CDN broken, so I had to switch to this one
  // Author: https://github.com/H0llyW00dzZ
  return `https://fastly.jsdelivr.net/npm/emoji-datasource-apple/img/${style}/64/${unified}.png`;
}

const AvatarPicker = dynamic(
  () => import("./emoji-picker").then((module) => module.AvatarPicker),
  { loading: () => null },
);

export { AvatarPicker };

export function Avatar(props: { model?: ModelType; avatar?: string }) {
  let LlmIcon = BotIconDefault;

  if (props.model) {
    const modelName = props.model.toLowerCase();

    if (modelName.startsWith("gemini")) {
      LlmIcon = BotIconGemini;
    } else if (modelName.startsWith("gemma")) {
      LlmIcon = BotIconGemma;
    } else if (modelName.startsWith("claude")) {
      LlmIcon = BotIconClaude;
    } else if (modelName.includes("llama")) {
      LlmIcon = BotIconMeta;
    } else if (
      modelName.startsWith("mixtral") ||
      modelName.startsWith("codestral")
    ) {
      LlmIcon = BotIconMistral;
    } else if (modelName.includes("deepseek")) {
      LlmIcon = BotIconDeepseek;
    } else if (modelName.startsWith("moonshot")) {
      LlmIcon = BotIconMoonshot;
    } else if (modelName.startsWith("qwen")) {
      LlmIcon = BotIconQwen;
    } else if (modelName.startsWith("ernie")) {
      LlmIcon = BotIconWenxin;
    } else if (modelName.startsWith("grok")) {
      LlmIcon = BotIconGrok;
    } else if (modelName.startsWith("hunyuan")) {
      LlmIcon = BotIconHunyuan;
    } else if (modelName.startsWith("doubao") || modelName.startsWith("ep-")) {
      LlmIcon = BotIconDoubao;
    } else if (
      modelName.includes("glm") ||
      modelName.startsWith("cogview-") ||
      modelName.startsWith("cogvideox-")
    ) {
      LlmIcon = BotIconChatglm;
    }

    return (
      <div className="no-dark">
        <LlmIcon className="user-avatar" width={30} height={30} />
      </div>
    );
  }

  return (
    <div className="user-avatar">
      {props.avatar && <EmojiAvatar avatar={props.avatar} />}
    </div>
  );
}

export function EmojiAvatar(props: { avatar: string; size?: number }) {
  const size = props.size ?? 18;
  return (
    <img
      src={getEmojiUrl(props.avatar, "apple")}
      alt={props.avatar}
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  );
}
