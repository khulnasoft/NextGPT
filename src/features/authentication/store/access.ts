import {
  GoogleSafetySettingsThreshold,
  ServiceProvider,
  StoreKey,
  ApiPath,
  OPENAI_BASE_URL,
  ANTHROPIC_BASE_URL,
  GEMINI_BASE_URL,
  BAIDU_BASE_URL,
  BYTEDANCE_BASE_URL,
  ALIBABA_BASE_URL,
  TENCENT_BASE_URL,
  MOONSHOT_BASE_URL,
  STABILITY_BASE_URL,
  IFLYTEK_BASE_URL,
  DEEPSEEK_BASE_URL,
  XAI_BASE_URL,
  CHATGLM_BASE_URL,
  SILICONFLOW_BASE_URL,
  AI302_BASE_URL,
  OPENROUTER_BASE_URL,
  GROQ_BASE_URL,
  TOGETHER_BASE_URL,
  FIREWORKS_BASE_URL,
  NOVITA_BASE_URL,
  DEEPINFRA_BASE_URL,
  MISTRAL_BASE_URL,
  GITHUB_MODELS_BASE_URL,
  CEREBRAS_BASE_URL,
  SAMBANOVA_BASE_URL,
  NVIDIA_BASE_URL,
} from "@/constants";
import { getHeaders } from "@/app/client/api";
import { getClientConfig } from "@/config/client";
import { createPersistStore } from "@/app/utils/store";
import { ensure } from "@/app/utils/clone";
import { DEFAULT_CONFIG } from "@/features/settings/store/config";
import { getModelProvider } from "@/app/utils/model";

export type CustomProviderFormat = "openai" | "anthropic" | "gemini";

export interface CustomProvider {
  /** stable slug used as provider id */
  id: string;
  /** display name; also the `@Name` suffix in model selectors */
  name: string;
  /** OpenAI-compatible or Anthropic base URL, e.g. https://api.example.com/v1 */
  baseUrl: string;
  apiKey: string;
  /** wire protocol; defaults to "openai" when absent */
  format?: CustomProviderFormat;
  /** model ids offered by this gateway */
  models: string[];
}

let fetchState = 0; // 0 not fetch, 1 fetching, 2 done

const isApp = getClientConfig()?.buildMode === "export";

const DEFAULT_OPENAI_URL = isApp ? OPENAI_BASE_URL : ApiPath.OpenAI;

const DEFAULT_GOOGLE_URL = isApp ? GEMINI_BASE_URL : ApiPath.Google;

const DEFAULT_ANTHROPIC_URL = isApp ? ANTHROPIC_BASE_URL : ApiPath.Anthropic;

const DEFAULT_BAIDU_URL = isApp ? BAIDU_BASE_URL : ApiPath.Baidu;

const DEFAULT_BYTEDANCE_URL = isApp ? BYTEDANCE_BASE_URL : ApiPath.ByteDance;

const DEFAULT_ALIBABA_URL = isApp ? ALIBABA_BASE_URL : ApiPath.Alibaba;

const DEFAULT_TENCENT_URL = isApp ? TENCENT_BASE_URL : ApiPath.Tencent;

const DEFAULT_MOONSHOT_URL = isApp ? MOONSHOT_BASE_URL : ApiPath.Moonshot;

const DEFAULT_STABILITY_URL = isApp ? STABILITY_BASE_URL : ApiPath.Stability;

const DEFAULT_IFLYTEK_URL = isApp ? IFLYTEK_BASE_URL : ApiPath.Iflytek;

const DEFAULT_DEEPSEEK_URL = isApp ? DEEPSEEK_BASE_URL : ApiPath.DeepSeek;

const DEFAULT_XAI_URL = isApp ? XAI_BASE_URL : ApiPath.XAI;

const DEFAULT_CHATGLM_URL = isApp ? CHATGLM_BASE_URL : ApiPath.ChatGLM;

const DEFAULT_SILICONFLOW_URL = isApp
  ? SILICONFLOW_BASE_URL
  : ApiPath.SiliconFlow;

const DEFAULT_AI302_URL = isApp ? AI302_BASE_URL : ApiPath.Ai302;

const DEFAULT_OPENROUTER_URL = isApp
  ? OPENROUTER_BASE_URL
  : ApiPath.OpenRouter;
const DEFAULT_GROQ_URL = isApp
  ? GROQ_BASE_URL
  : ApiPath.Groq;

const DEFAULT_TOGETHER_URL = isApp
  ? TOGETHER_BASE_URL
  : ApiPath.Together;

const DEFAULT_FIREWORKS_URL = isApp
  ? FIREWORKS_BASE_URL
  : ApiPath.Fireworks;

const DEFAULT_NOVITA_URL = isApp
  ? NOVITA_BASE_URL
  : ApiPath.Novita;

const DEFAULT_DEEPINFRA_URL = isApp
  ? DEEPINFRA_BASE_URL
  : ApiPath.DeepInfra;

const DEFAULT_MISTRAL_URL = isApp
  ? MISTRAL_BASE_URL
  : ApiPath.Mistral;
const DEFAULT_GITHUB_MODELS_URL = isApp
  ? GITHUB_MODELS_BASE_URL
  : ApiPath.GitHubModels;

const DEFAULT_CEREBRAS_URL = isApp
  ? CEREBRAS_BASE_URL
  : ApiPath.Cerebras;

const DEFAULT_SAMBANOVA_URL = isApp
  ? SAMBANOVA_BASE_URL
  : ApiPath.SambaNova;

const DEFAULT_NVIDIA_URL = isApp
  ? NVIDIA_BASE_URL
  : ApiPath.Nvidia;

const DEFAULT_ACCESS_STATE = {
  accessCode: "",
  useCustomConfig: false,

  provider: ServiceProvider.OpenAI,

  // openai
  openaiUrl: DEFAULT_OPENAI_URL,
  openaiApiKey: "",

  // azure
  azureUrl: "",
  azureApiKey: "",
  azureApiVersion: "2023-08-01-preview",

  // google ai studio
  googleUrl: DEFAULT_GOOGLE_URL,
  googleApiKey: "",
  googleApiVersion: "v1",
  googleSafetySettings: GoogleSafetySettingsThreshold.BLOCK_ONLY_HIGH,

  // anthropic
  anthropicUrl: DEFAULT_ANTHROPIC_URL,
  anthropicApiKey: "",
  anthropicApiVersion: "2023-06-01",

  // baidu
  baiduUrl: DEFAULT_BAIDU_URL,
  baiduApiKey: "",
  baiduSecretKey: "",

  // bytedance
  bytedanceUrl: DEFAULT_BYTEDANCE_URL,
  bytedanceApiKey: "",

  // alibaba
  alibabaUrl: DEFAULT_ALIBABA_URL,
  alibabaApiKey: "",

  // moonshot
  moonshotUrl: DEFAULT_MOONSHOT_URL,
  moonshotApiKey: "",

  //stability
  stabilityUrl: DEFAULT_STABILITY_URL,
  stabilityApiKey: "",

  // tencent
  tencentUrl: DEFAULT_TENCENT_URL,
  tencentSecretKey: "",
  tencentSecretId: "",

  // iflytek
  iflytekUrl: DEFAULT_IFLYTEK_URL,
  iflytekApiKey: "",
  iflytekApiSecret: "",

  // deepseek
  deepseekUrl: DEFAULT_DEEPSEEK_URL,
  deepseekApiKey: "",

  // xai
  xaiUrl: DEFAULT_XAI_URL,
  xaiApiKey: "",

  // chatglm
  chatglmUrl: DEFAULT_CHATGLM_URL,
  chatglmApiKey: "",

  // siliconflow
  siliconflowUrl: DEFAULT_SILICONFLOW_URL,
  siliconflowApiKey: "",

  // 302.AI
  ai302Url: DEFAULT_AI302_URL,
  ai302ApiKey: "",

  // OpenRouter
  openrouterUrl: DEFAULT_OPENROUTER_URL,
  openrouterApiKey: "",
  // Groq
  groqUrl: DEFAULT_GROQ_URL,
  groqApiKey: "",

  // Together AI
  togetherUrl: DEFAULT_TOGETHER_URL,
  togetherApiKey: "",

  // Fireworks AI
  fireworksUrl: DEFAULT_FIREWORKS_URL,
  fireworksApiKey: "",

  // Novita AI
  novitaUrl: DEFAULT_NOVITA_URL,
  novitaApiKey: "",

  // DeepInfra
  deepinfraUrl: DEFAULT_DEEPINFRA_URL,
  deepinfraApiKey: "",

  // Mistral AI
  mistralUrl: DEFAULT_MISTRAL_URL,
  mistralApiKey: "",
  // GitHub Models
  githubmodelsUrl: DEFAULT_GITHUB_MODELS_URL,
  githubmodelsApiKey: "",

  // Cerebras
  cerebrasUrl: DEFAULT_CEREBRAS_URL,
  cerebrasApiKey: "",

  // SambaNova
  sambanovaUrl: DEFAULT_SAMBANOVA_URL,
  sambanovaApiKey: "",

  // NVIDIA NIM
  nvidiaUrl: DEFAULT_NVIDIA_URL,
  nvidiaApiKey: "",

  // user-defined OpenAI-compatible gateways
  customProviders: [] as CustomProvider[],

  // server config
  needCode: true,
  hideUserApiKey: false,
  hideBalanceQuery: false,
  disableGPT4: false,
  disableFastLink: false,
  customModels: "",
  defaultModel: "",
  visionModels: "",

  // tts config
  edgeTTSVoiceName: "zh-CN-YunxiNeural",
};

export const useAccessStore = createPersistStore(
  { ...DEFAULT_ACCESS_STATE },

  (set, get) => ({
    enabledAccessControl() {
      this.fetch();

      return get().needCode;
    },
    getVisionModels() {
      this.fetch();
      return get().visionModels;
    },
    edgeVoiceName() {
      this.fetch();

      return get().edgeTTSVoiceName;
    },

    isValidOpenAI() {
      return ensure(get(), ["openaiApiKey"]);
    },

    isValidAzure() {
      return ensure(get(), ["azureUrl", "azureApiKey", "azureApiVersion"]);
    },

    isValidGoogle() {
      return ensure(get(), ["googleApiKey"]);
    },

    isValidAnthropic() {
      return ensure(get(), ["anthropicApiKey"]);
    },

    isValidBaidu() {
      return ensure(get(), ["baiduApiKey", "baiduSecretKey"]);
    },

    isValidByteDance() {
      return ensure(get(), ["bytedanceApiKey"]);
    },

    isValidAlibaba() {
      return ensure(get(), ["alibabaApiKey"]);
    },

    isValidTencent() {
      return ensure(get(), ["tencentSecretKey", "tencentSecretId"]);
    },

    isValidMoonshot() {
      return ensure(get(), ["moonshotApiKey"]);
    },
    isValidIflytek() {
      return ensure(get(), ["iflytekApiKey"]);
    },
    isValidDeepSeek() {
      return ensure(get(), ["deepseekApiKey"]);
    },

    isValidXAI() {
      return ensure(get(), ["xaiApiKey"]);
    },

    isValidChatGLM() {
      return ensure(get(), ["chatglmApiKey"]);
    },

    isValidSiliconFlow() {
      return ensure(get(), ["siliconflowApiKey"]);
    },

    isValidAi302() {
      return ensure(get(), ["ai302ApiKey"]);
    },

    isValidOpenRouter() {
      return ensure(get(), ["openrouterApiKey"]);
    },

    isValidGroq() {
      return ensure(get(), ["groqApiKey"]);
    },

    isValidTogether() {
      return ensure(get(), ["togetherApiKey"]);
    },

    isValidFireworks() {
      return ensure(get(), ["fireworksApiKey"]);
    },

    isValidNovita() {
      return ensure(get(), ["novitaApiKey"]);
    },

    isValidDeepInfra() {
      return ensure(get(), ["deepinfraApiKey"]);
    },

    isValidMistral() {
      return ensure(get(), ["mistralApiKey"]);
    },

    isValidGitHubModels() {
      return ensure(get(), ["githubmodelsApiKey"]);
    },

    isValidCerebras() {
      return ensure(get(), ["cerebrasApiKey"]);
    },

    isValidSambaNova() {
      return ensure(get(), ["sambanovaApiKey"]);
    },

    isValidNvidia() {
      return ensure(get(), ["nvidiaApiKey"]);
    },

    isValidCustomProviders() {
      return (get().customProviders ?? []).some(
        (p) => !!p.baseUrl?.trim(),
      );
    },

    isAuthorized() {
      this.fetch();

      // has token or has code or disabled access control
      return (
        this.isValidOpenAI() ||
        this.isValidAzure() ||
        this.isValidGoogle() ||
        this.isValidAnthropic() ||
        this.isValidBaidu() ||
        this.isValidByteDance() ||
        this.isValidAlibaba() ||
        this.isValidTencent() ||
        this.isValidMoonshot() ||
        this.isValidIflytek() ||
        this.isValidDeepSeek() ||
        this.isValidXAI() ||
        this.isValidChatGLM() ||
        this.isValidSiliconFlow() ||
        this.isValidAi302() ||
        this.isValidOpenRouter() ||
        this.isValidGroq() ||
        this.isValidTogether() ||
        this.isValidFireworks() ||
        this.isValidNovita() ||
        this.isValidDeepInfra() ||
        this.isValidMistral() ||
        this.isValidGitHubModels() ||
        this.isValidCerebras() ||
        this.isValidSambaNova() ||
        this.isValidNvidia() ||
        this.isValidCustomProviders() ||
        !this.enabledAccessControl() ||
        (this.enabledAccessControl() && ensure(get(), ["accessCode"]))
      );
    },
    fetch() {
      if (fetchState > 0 || getClientConfig()?.buildMode === "export") return;
      fetchState = 1;
      fetch("/api/config", {
        method: "post",
        body: null,
        headers: {
          ...getHeaders(),
        },
      })
        .then((res) => res.json())
        .then((res) => {
          const defaultModel = res.defaultModel ?? "";
          if (defaultModel !== "") {
            const [model, providerName] = getModelProvider(defaultModel);
            DEFAULT_CONFIG.modelConfig.model = model;
            DEFAULT_CONFIG.modelConfig.providerName = providerName as ServiceProvider;
          }

          return res;
        })
        .then((res: DangerConfig) => {
          console.log("[Config] got config from server", res);
          set(() => ({ ...res }));
        })
        .catch(() => {
          console.error("[Config] failed to fetch config");
        })
        .finally(() => {
          fetchState = 2;
        });
    },
  }),
  {
    name: StoreKey.Access,
    version: 2,
    migrate(persistedState, version) {
      if (version < 2) {
        const state = persistedState as {
          token: string;
          openaiApiKey: string;
          azureApiVersion: string;
          googleApiKey: string;
        };
        state.openaiApiKey = state.token;
        state.azureApiVersion = "2023-08-01-preview";
      }

      return persistedState as any;
    },
  },
);
