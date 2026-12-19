import { useMemo } from "react";

import { ListItem, PasswordInput, Select } from "@/components/ui/ui-lib";
import Locale from "@/i18n/locales";
import {
  AI302,
  Alibaba,
  Anthropic,
  Azure,
  Baidu,
  ByteDance,
  ChatGLM,
  DeepSeek,
  Google,
  GoogleSafetySettingsThreshold,
  Iflytek,
  Moonshot,
  OPENAI_BASE_URL,
  Groq,
  Together,
  Fireworks,
  Novita,
  DeepInfra,
  Mistral,
  GitHubModels,
  Cerebras,
  SambaNova,
  Nvidia,
  OpenRouter,
  ServiceProvider,
  SiliconFlow,
  Stability,
  Tencent,
  XAI,
} from "@/constants";
import { useAccessStore } from "@/app/store";
import { getClientConfig } from "@/config/client";

type AccessState = ReturnType<typeof useAccessStore.getState>;
type StringAccessKey = {
  [K in keyof AccessState]: AccessState[K] extends string ? K : never;
}[keyof AccessState];

type FieldLabels = {
  Title: string;
  SubTitle?: string;
  Placeholder?: string;
};

type CredentialField = {
  kind: "text" | "secret" | "select";
  storeKey: StringAccessKey;
  title: string;
  subTitle?: string;
  placeholder?: string;
  options?: Record<string, string>;
};

function textField(
  storeKey: StringAccessKey,
  labels: FieldLabels,
  exampleEndpoint?: string,
  placeholder?: string,
): CredentialField {
  return {
    kind: "text",
    storeKey,
    title: labels.Title,
    subTitle:
      exampleEndpoint !== undefined
        ? (labels.SubTitle ?? "") + exampleEndpoint
        : labels.SubTitle,
    placeholder: placeholder ?? exampleEndpoint,
  };
}

function secretField(
  storeKey: StringAccessKey,
  labels: FieldLabels,
): CredentialField {
  return {
    kind: "secret",
    storeKey,
    title: labels.Title,
    subTitle: labels.SubTitle,
    placeholder: labels.Placeholder,
  };
}

const A = Locale.Settings.Access;

const PROVIDER_CREDENTIALS: Array<{
  provider: ServiceProvider;
  fields: CredentialField[];
}> = [
  {
    provider: ServiceProvider.OpenAI,
    fields: [
      textField("openaiUrl", A.OpenAI.Endpoint, undefined, OPENAI_BASE_URL),
      secretField("openaiApiKey", A.OpenAI.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Azure,
    fields: [
      textField("azureUrl", A.Azure.Endpoint, Azure.ExampleEndpoint),
      secretField("azureApiKey", A.Azure.ApiKey),
      {
        kind: "text",
        storeKey: "azureApiVersion",
        title: A.Azure.ApiVerion.Title,
        subTitle: A.Azure.ApiVerion.SubTitle,
        placeholder: "2023-08-01-preview",
      },
    ],
  },
  {
    provider: ServiceProvider.Google,
    fields: [
      textField("googleUrl", A.Google.Endpoint, Google.ExampleEndpoint),
      secretField("googleApiKey", A.Google.ApiKey),
      {
        kind: "text",
        storeKey: "googleApiVersion",
        title: A.Google.ApiVersion.Title,
        subTitle: A.Google.ApiVersion.SubTitle,
        placeholder: "2023-08-01-preview",
      },
      {
        kind: "select",
        storeKey: "googleSafetySettings",
        title: A.Google.GoogleSafetySettings.Title,
        subTitle: A.Google.GoogleSafetySettings.SubTitle,
        options: GoogleSafetySettingsThreshold,
      },
    ],
  },
  {
    provider: ServiceProvider.Anthropic,
    fields: [
      textField("anthropicUrl", A.Anthropic.Endpoint, Anthropic.ExampleEndpoint),
      secretField("anthropicApiKey", A.Anthropic.ApiKey),
      {
        kind: "text",
        storeKey: "anthropicApiVersion",
        title: A.Anthropic.ApiVerion.Title,
        subTitle: A.Anthropic.ApiVerion.SubTitle,
        placeholder: Anthropic.Vision,
      },
    ],
  },
  {
    provider: ServiceProvider.Baidu,
    fields: [
      textField("baiduUrl", A.Baidu.Endpoint, undefined, Baidu.ExampleEndpoint),
      secretField("baiduApiKey", A.Baidu.ApiKey),
      secretField("baiduSecretKey", A.Baidu.SecretKey),
    ],
  },
  {
    provider: ServiceProvider.ByteDance,
    fields: [
      textField(
        "bytedanceUrl",
        A.ByteDance.Endpoint,
        ByteDance.ExampleEndpoint,
      ),
      secretField("bytedanceApiKey", A.ByteDance.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Alibaba,
    fields: [
      textField("alibabaUrl", A.Alibaba.Endpoint, Alibaba.ExampleEndpoint),
      secretField("alibabaApiKey", A.Alibaba.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Tencent,
    fields: [
      textField("tencentUrl", A.Tencent.Endpoint, undefined, Tencent.ExampleEndpoint),
      secretField("tencentSecretId", A.Tencent.ApiKey),
      secretField("tencentSecretKey", A.Tencent.SecretKey),
    ],
  },
  {
    provider: ServiceProvider.Moonshot,
    fields: [
      textField("moonshotUrl", A.Moonshot.Endpoint, Moonshot.ExampleEndpoint),
      secretField("moonshotApiKey", A.Moonshot.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.DeepSeek,
    fields: [
      textField("deepseekUrl", A.DeepSeek.Endpoint, DeepSeek.ExampleEndpoint),
      secretField("deepseekApiKey", A.DeepSeek.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Stability,
    fields: [
      textField("stabilityUrl", A.Stability.Endpoint, Stability.ExampleEndpoint),
      secretField("stabilityApiKey", A.Stability.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Iflytek,
    fields: [
      textField("iflytekUrl", A.Iflytek.Endpoint, Iflytek.ExampleEndpoint),
      secretField("iflytekApiKey", A.Iflytek.ApiKey),
      secretField("iflytekApiSecret", A.Iflytek.ApiSecret),
    ],
  },
  {
    provider: ServiceProvider.XAI,
    fields: [
      textField("xaiUrl", A.XAI.Endpoint, XAI.ExampleEndpoint),
      secretField("xaiApiKey", A.XAI.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.ChatGLM,
    fields: [
      textField("chatglmUrl", A.ChatGLM.Endpoint, ChatGLM.ExampleEndpoint),
      secretField("chatglmApiKey", A.ChatGLM.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.SiliconFlow,
    fields: [
      textField(
        "siliconflowUrl",
        A.SiliconFlow.Endpoint,
        SiliconFlow.ExampleEndpoint,
      ),
      secretField("siliconflowApiKey", A.SiliconFlow.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Ai302,
    fields: [
      textField("ai302Url", A.AI302.Endpoint, AI302.ExampleEndpoint),
      secretField("ai302ApiKey", A.AI302.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.OpenRouter,
    fields: [
      textField("openrouterUrl", A.OpenRouter.Endpoint, OpenRouter.ExampleEndpoint),
      secretField("openrouterApiKey", A.OpenRouter.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Groq,
    fields: [
      textField("groqUrl", A.Groq.Endpoint, Groq.ExampleEndpoint),
      secretField("groqApiKey", A.Groq.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Together,
    fields: [
      textField("togetherUrl", A.Together.Endpoint, Together.ExampleEndpoint),
      secretField("togetherApiKey", A.Together.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Fireworks,
    fields: [
      textField("fireworksUrl", A.Fireworks.Endpoint, Fireworks.ExampleEndpoint),
      secretField("fireworksApiKey", A.Fireworks.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Novita,
    fields: [
      textField("novitaUrl", A.Novita.Endpoint, Novita.ExampleEndpoint),
      secretField("novitaApiKey", A.Novita.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.DeepInfra,
    fields: [
      textField("deepinfraUrl", A.DeepInfra.Endpoint, DeepInfra.ExampleEndpoint),
      secretField("deepinfraApiKey", A.DeepInfra.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Mistral,
    fields: [
      textField("mistralUrl", A.Mistral.Endpoint, Mistral.ExampleEndpoint),
      secretField("mistralApiKey", A.Mistral.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.GitHubModels,
    fields: [
      textField("githubmodelsUrl", A.GitHubModels.Endpoint, GitHubModels.ExampleEndpoint),
      secretField("githubmodelsApiKey", A.GitHubModels.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Cerebras,
    fields: [
      textField("cerebrasUrl", A.Cerebras.Endpoint, Cerebras.ExampleEndpoint),
      secretField("cerebrasApiKey", A.Cerebras.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.SambaNova,
    fields: [
      textField("sambanovaUrl", A.SambaNova.Endpoint, SambaNova.ExampleEndpoint),
      secretField("sambanovaApiKey", A.SambaNova.ApiKey),
    ],
  },
  {
    provider: ServiceProvider.Nvidia,
    fields: [
      textField("nvidiaUrl", A.Nvidia.Endpoint, Nvidia.ExampleEndpoint),
      secretField("nvidiaApiKey", A.Nvidia.ApiKey),
    ],
  },
];

function CredentialInput({ field }: { field: CredentialField }) {
  const accessStore = useAccessStore();
  const value = accessStore[field.storeKey];
  const update = (v: string) =>
    accessStore.update((access) => {
      (access as Record<string, unknown>)[field.storeKey] = v;
    });

  if (field.kind === "select") {
    return (
      <Select
        aria-label={field.title}
        value={String(value ?? "")}
        onChange={(e) => update(e.target.value)}
      >
        {Object.entries(field.options ?? {}).map(([k, v]) => (
          <option value={v} key={k}>
            {k}
          </option>
        ))}
      </Select>
    );
  }

  if (field.kind === "secret") {
    return (
      <PasswordInput
        aria={Locale.Settings.ShowPassword}
        aria-label={field.title}
        value={String(value ?? "")}
        type="text"
        placeholder={field.placeholder}
        onChange={(e) => update(e.currentTarget.value)}
      />
    );
  }

  return (
    <input
      aria-label={field.title}
      type="text"
      value={String(value ?? "")}
      placeholder={field.placeholder}
      onChange={(e) => update(e.currentTarget.value)}
    ></input>
  );
}

function ProviderCredentialFields({
  provider,
  fields,
}: {
  provider: ServiceProvider;
  fields: CredentialField[];
}) {
  const accessStore = useAccessStore();
  if (accessStore.provider !== provider) return null;
  return (
    <>
      {fields.map((field) => (
        <ListItem
          key={`${provider}-${field.storeKey}`}
          title={field.title}
          subTitle={field.subTitle}
        >
          <CredentialInput field={field} />
        </ListItem>
      ))}
    </>
  );
}

export function ProviderConfigSection() {
  const accessStore = useAccessStore();
  const clientConfig = useMemo(() => getClientConfig(), []);

  const useCustomConfigComponent = // Conditionally render the following ListItem based on clientConfig.isApp
    !clientConfig?.isApp && ( // only show if isApp is false
      <ListItem
        title={Locale.Settings.Access.CustomEndpoint.Title}
        subTitle={Locale.Settings.Access.CustomEndpoint.SubTitle}
      >
        <input
          aria-label={Locale.Settings.Access.CustomEndpoint.Title}
          type="checkbox"
          checked={accessStore.useCustomConfig}
          onChange={(e) =>
            accessStore.update(
              (access) => (access.useCustomConfig = e.currentTarget.checked),
            )
          }
        ></input>
      </ListItem>
    );

  return !accessStore.hideUserApiKey ? (
    <>
      {useCustomConfigComponent}
      {accessStore.useCustomConfig && (
        <>
          <ListItem
            title={Locale.Settings.Access.Provider.Title}
            subTitle={Locale.Settings.Access.Provider.SubTitle}
          >
            <Select
              aria-label={Locale.Settings.Access.Provider.Title}
              value={accessStore.provider}
              onChange={(e) => {
                accessStore.update(
                  (access) =>
                    (access.provider = e.target.value as ServiceProvider),
                );
              }}
            >
              {Object.entries(ServiceProvider).map(([k, v]) => (
                <option value={v} key={k}>
                  {k}
                </option>
              ))}
            </Select>
          </ListItem>

          {PROVIDER_CREDENTIALS.map(({ provider, fields }) => (
            <ProviderCredentialFields
              key={provider}
              provider={provider}
              fields={fields}
            />
          ))}
        </>
      )}
    </>
  ) : null;
}
