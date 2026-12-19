export const STABILITY_BASE_URL = "https://api.stability.ai";

export const OPENAI_BASE_URL = "https://api.openai.com";
export const ANTHROPIC_BASE_URL = "https://api.anthropic.com";

export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/";

export const BAIDU_BASE_URL = "https://aip.baidubce.com";
export const BAIDU_OATUH_URL = `${BAIDU_BASE_URL}/oauth/2.0/token`;

export const BYTEDANCE_BASE_URL = "https://ark.cn-beijing.volces.com";

export const ALIBABA_BASE_URL = "https://dashscope.aliyuncs.com/api/";

export const TENCENT_BASE_URL = "https://hunyuan.tencentcloudapi.com";

export const MOONSHOT_BASE_URL = "https://api.moonshot.ai";
export const IFLYTEK_BASE_URL = "https://spark-api-open.xf-yun.com";

export const DEEPSEEK_BASE_URL = "https://api.deepseek.com";

export const XAI_BASE_URL = "https://api.x.ai";

export const CHATGLM_BASE_URL = "https://open.bigmodel.cn";

export const SILICONFLOW_BASE_URL = "https://api.siliconflow.cn";

export const AI302_BASE_URL = "https://api.302.ai";

export const OPENROUTER_BASE_URL = "https://openrouter.ai/api";
export const GROQ_BASE_URL = "https://api.groq.com/openai";
export const TOGETHER_BASE_URL = "https://api.together.xyz";
export const FIREWORKS_BASE_URL = "https://api.fireworks.ai/inference";
export const NOVITA_BASE_URL = "https://api.novita.ai/openai";
export const DEEPINFRA_BASE_URL = "https://api.deepinfra.com/v1/openai";
export const MISTRAL_BASE_URL = "https://api.mistral.ai";
export const GITHUB_MODELS_BASE_URL = "https://models.github.ai";
export const CEREBRAS_BASE_URL = "https://api.cerebras.ai/v1";
export const SAMBANOVA_BASE_URL = "https://api.sambanova.ai/v1";
export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";

export const CACHE_URL_PREFIX = "/api/cache";
export const UPLOAD_URL = `${CACHE_URL_PREFIX}/upload`;

export const Stability = {
  GeneratePath: "v2beta/stable-image/generate",
  ExampleEndpoint: "https://api.stability.ai",
};

export const Anthropic = {
  ChatPath: "v1/messages",
  ChatPath1: "v1/complete",
  ExampleEndpoint: "https://api.anthropic.com",
  Vision: "2023-06-01",
};

export const OpenaiPath = {
  ChatPath: "v1/chat/completions",
  SpeechPath: "v1/audio/speech",
  ImagePath: "v1/images/generations",
  UsagePath: "dashboard/billing/usage",
  SubsPath: "dashboard/billing/subscription",
  ListModelPath: "v1/models",
};

export const Azure = {
  ChatPath: (deployName: string, apiVersion: string) =>
    `deployments/${deployName}/chat/completions?api-version=${apiVersion}`,
  ImagePath: (deployName: string, apiVersion: string) =>
    `deployments/${deployName}/images/generations?api-version=${apiVersion}`,
  ExampleEndpoint: "https://{resource-url}/openai",
};

export const Google = {
  ExampleEndpoint: "https://generativelanguage.googleapis.com/",
  ChatPath: (modelName: string) =>
    `v1beta/models/${modelName}:streamGenerateContent`,
};

export const Baidu = {
  ExampleEndpoint: BAIDU_BASE_URL,
  ChatPath: (modelName: string) => {
    let endpoint = modelName;
    if (modelName === "ernie-4.0-8k") {
      endpoint = "completions_pro";
    }
    if (modelName === "ernie-4.0-8k-preview-0518") {
      endpoint = "completions_adv_pro";
    }
    if (modelName === "ernie-3.5-8k") {
      endpoint = "completions";
    }
    if (modelName === "ernie-speed-8k") {
      endpoint = "ernie_speed";
    }
    return `rpc/2.0/ai_custom/v1/wenxinworkshop/chat/${endpoint}`;
  },
};

export const ByteDance = {
  ExampleEndpoint: "https://ark.cn-beijing.volces.com/api/",
  ChatPath: "api/v3/chat/completions",
};

export const Alibaba = {
  ExampleEndpoint: ALIBABA_BASE_URL,
  ChatPath: (modelName: string) => {
    if (modelName.includes("vl") || modelName.includes("omni")) {
      return "v1/services/aigc/multimodal-generation/generation";
    }
    return `v1/services/aigc/text-generation/generation`;
  },
};

export const Tencent = {
  ExampleEndpoint: TENCENT_BASE_URL,
};

export const Moonshot = {
  ExampleEndpoint: MOONSHOT_BASE_URL,
  ChatPath: "v1/chat/completions",
};

export const Iflytek = {
  ExampleEndpoint: IFLYTEK_BASE_URL,
  ChatPath: "v1/chat/completions",
};

export const DeepSeek = {
  ExampleEndpoint: DEEPSEEK_BASE_URL,
  ChatPath: "chat/completions",
};

export const XAI = {
  ExampleEndpoint: XAI_BASE_URL,
  ChatPath: "v1/chat/completions",
};

export const ChatGLM = {
  ExampleEndpoint: CHATGLM_BASE_URL,
  ChatPath: "api/paas/v4/chat/completions",
  ImagePath: "api/paas/v4/images/generations",
  VideoPath: "api/paas/v4/videos/generations",
};

export const SiliconFlow = {
  ExampleEndpoint: SILICONFLOW_BASE_URL,
  ChatPath: "v1/chat/completions",
  ListModelPath: "v1/models?&sub_type=chat",
};

export const AI302 = {
  ExampleEndpoint: AI302_BASE_URL,
  ChatPath: "v1/chat/completions",
  EmbeddingsPath: "jina/v1/embeddings",
  ListModelPath: "v1/models?llm=1",
};

export const OpenRouter = {
  ExampleEndpoint: OPENROUTER_BASE_URL,
  ChatPath: "v1/chat/completions",
  ListModelPath: "v1/models",
};
export const Groq = {
  ExampleEndpoint: GROQ_BASE_URL,
  ChatPath: "v1/chat/completions",
  ListModelPath: "v1/models",
};
export const Together = {
  ExampleEndpoint: TOGETHER_BASE_URL,
  ChatPath: "v1/chat/completions",
  ListModelPath: "v1/models",
};
export const Fireworks = {
  ExampleEndpoint: FIREWORKS_BASE_URL,
  ChatPath: "v1/chat/completions",
  ListModelPath: "v1/models",
};
export const Novita = {
  ExampleEndpoint: NOVITA_BASE_URL,
  ChatPath: "v1/chat/completions",
  ListModelPath: "v1/models",
};
export const DeepInfra = {
  ExampleEndpoint: DEEPINFRA_BASE_URL,
  ChatPath: "chat/completions",
  ListModelPath: "models/list",
};
export const Mistral = {
  ExampleEndpoint: MISTRAL_BASE_URL,
  ChatPath: "v1/chat/completions",
  ListModelPath: "v1/models",
};
export const GitHubModels = {
  ExampleEndpoint: GITHUB_MODELS_BASE_URL,
  ChatPath: "inference/chat/completions",
  ListModelPath: "catalog/models",
};
export const Cerebras = {
  ExampleEndpoint: CEREBRAS_BASE_URL,
  ChatPath: "chat/completions",
  ListModelPath: "models",
};
export const SambaNova = {
  ExampleEndpoint: SAMBANOVA_BASE_URL,
  ChatPath: "chat/completions",
  ListModelPath: "models",
};
export const Nvidia = {
  ExampleEndpoint: NVIDIA_BASE_URL,
  ChatPath: "chat/completions",
  ListModelPath: "models",
};


