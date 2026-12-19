import { ApiPath } from "@/constants";
import { NextRequest } from "next/server";
import { handle as openaiHandler } from "@/providers/adapters/openai";
import { handle as azureHandler } from "@/providers/adapters/azure";
import { handle as googleHandler } from "@/providers/adapters/google";
import { handle as anthropicHandler } from "@/providers/adapters/anthropic";
import { handle as baiduHandler } from "@/providers/adapters/baidu";
import { handle as bytedanceHandler } from "@/providers/adapters/bytedance";
import { handle as alibabaHandler } from "@/providers/adapters/alibaba";
import { handle as moonshotHandler } from "@/providers/adapters/moonshot";
import { handle as stabilityHandler } from "@/providers/adapters/stability";
import { handle as iflytekHandler } from "@/providers/adapters/iflytek";
import { handle as deepseekHandler } from "@/providers/adapters/deepseek";
import { handle as siliconflowHandler } from "@/providers/adapters/siliconflow";
import { handle as xaiHandler } from "@/providers/adapters/xai";
import { handle as chatglmHandler } from "@/providers/adapters/glm";
import { handle as proxyHandler } from "@/providers/adapters/proxy";
import { handle as ai302Handler } from "@/providers/adapters/302ai";
import { handle as openrouterHandler } from "@/providers/adapters/openrouter";
import { handle as groqHandler } from "@/providers/adapters/groq";
import { handle as togetherHandler } from "@/providers/adapters/together";
import { handle as fireworksHandler } from "@/providers/adapters/fireworks";
import { handle as novitaHandler } from "@/providers/adapters/novita";
import { handle as deepinfraHandler } from "@/providers/adapters/deepinfra";
import { handle as mistralHandler } from "@/providers/adapters/mistral";
import { handle as githubmodelsHandler } from "@/providers/adapters/githubmodels";
import { handle as cerebrasHandler } from "@/providers/adapters/cerebras";
import { handle as sambanovaHandler } from "@/providers/adapters/sambanova";
import { handle as nvidiaHandler } from "@/providers/adapters/nvidia";

async function handle(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string; path: string[] }> },
) {
  const resolvedParams = await params;
  const apiPath = `/api/${resolvedParams.provider}`;
  console.log(`[${resolvedParams.provider} Route] params `, resolvedParams);
  switch (apiPath) {
    case ApiPath.Azure:
      return azureHandler(req, { params: resolvedParams });
    case ApiPath.Google:
      return googleHandler(req, { params: resolvedParams });
    case ApiPath.Anthropic:
      return anthropicHandler(req, { params: resolvedParams });
    case ApiPath.Baidu:
      return baiduHandler(req, { params: resolvedParams });
    case ApiPath.ByteDance:
      return bytedanceHandler(req, { params: resolvedParams });
    case ApiPath.Alibaba:
      return alibabaHandler(req, { params: resolvedParams });
    // case ApiPath.Tencent: using "/api/tencent"
    case ApiPath.Moonshot:
      return moonshotHandler(req, { params: resolvedParams });
    case ApiPath.Stability:
      return stabilityHandler(req, { params: resolvedParams });
    case ApiPath.Iflytek:
      return iflytekHandler(req, { params: resolvedParams });
    case ApiPath.DeepSeek:
      return deepseekHandler(req, { params: resolvedParams });
    case ApiPath.XAI:
      return xaiHandler(req, { params: resolvedParams });
    case ApiPath.ChatGLM:
      return chatglmHandler(req, { params: resolvedParams });
    case ApiPath.SiliconFlow:
      return siliconflowHandler(req, { params: resolvedParams });
    case ApiPath.OpenAI:
      return openaiHandler(req, { params: resolvedParams });
    case ApiPath.Ai302:
      return ai302Handler(req, { params: resolvedParams });
    case ApiPath.OpenRouter:
      return openrouterHandler(req, { params: resolvedParams });
    case ApiPath.Groq:
      return groqHandler(req, { params: resolvedParams });
    case ApiPath.Together:
      return togetherHandler(req, { params: resolvedParams });
    case ApiPath.Fireworks:
      return fireworksHandler(req, { params: resolvedParams });
    case ApiPath.Novita:
      return novitaHandler(req, { params: resolvedParams });
    case ApiPath.DeepInfra:
      return deepinfraHandler(req, { params: resolvedParams });
    case ApiPath.Mistral:
      return mistralHandler(req, { params: resolvedParams });
    case ApiPath.GitHubModels:
      return githubmodelsHandler(req, { params: resolvedParams });
    case ApiPath.Cerebras:
      return cerebrasHandler(req, { params: resolvedParams });
    case ApiPath.SambaNova:
      return sambanovaHandler(req, { params: resolvedParams });
    case ApiPath.Nvidia:
      return nvidiaHandler(req, { params: resolvedParams });
    default:
      return proxyHandler(req, { params: resolvedParams });
  }
}

export const GET = handle;
export const POST = handle;

export const runtime = "edge";
export const preferredRegion = [
  "arn1",
  "bom1",
  "cdg1",
  "cle1",
  "cpt1",
  "dub1",
  "fra1",
  "gru1",
  "hnd1",
  "iad1",
  "icn1",
  "kix1",
  "lhr1",
  "pdx1",
  "sfo1",
  "sin1",
  "syd1",
];
