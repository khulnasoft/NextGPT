import { getClientApi } from "../../src/app/client/api";
import { ServiceProvider } from "../../src/providers/registry";
import {
  createCustomGatewayApi,
  findCustomProvider,
  parseCustomProvidersImport,
  slugifyProviderId,
} from "../../src/app/client/platforms/custom";
import { useAccessStore, useAppConfig } from "../../src/app/store";
import type { LLMModel } from "../../src/app/client/api";
import type { CustomProvider } from "../../src/features/authentication/store/access";

const GATEWAY: CustomProvider = {
  id: "my-gateway",
  name: "My Gateway",
  baseUrl: "http://localhost:11434/v1",
  apiKey: "test-key",
  models: ["llama3.2", "qwen2.5"],
};

function setCustomProviders(providers: CustomProvider[]) {
  useAccessStore.getState().update((s) => {
    s.customProviders = providers;
  });
}

afterEach(() => {
  setCustomProviders([]);
  useAppConfig.getState().reset();
});

describe("findCustomProvider", () => {
  test("returns undefined when no custom providers are configured", () => {
    expect(findCustomProvider("My Gateway")).toBeUndefined();
    expect(findCustomProvider("my-gateway")).toBeUndefined();
  });

  test("matches by display name case-insensitively", () => {
    setCustomProviders([GATEWAY]);
    expect(findCustomProvider("my gateway")).toEqual(GATEWAY);
    expect(findCustomProvider("MY GATEWAY")).toEqual(GATEWAY);
  });

  test("matches by provider id", () => {
    setCustomProviders([GATEWAY]);
    expect(findCustomProvider("my-gateway")).toEqual(GATEWAY);
  });

  test("does not match built-in provider names", () => {
    setCustomProviders([GATEWAY]);
    expect(findCustomProvider("OpenAI")).toBeUndefined();
    expect(findCustomProvider("Groq")).toBeUndefined();
    expect(findCustomProvider(undefined)).toBeUndefined();
  });
});

describe("getClientApi with custom providers", () => {
  test("returns an OpenAICompatibleApi for a configured gateway", () => {
    setCustomProviders([GATEWAY]);
    const api = getClientApi("My Gateway" as ServiceProvider);
    expect(api.llm.constructor.name).toBe("OpenAICompatibleApi");
  });

  test("built-in providers still resolve normally", () => {
    setCustomProviders([GATEWAY]);
    expect(
      getClientApi(ServiceProvider.Groq).llm.constructor.name,
    ).toBe("GroqApi");
    expect(
      getClientApi(ServiceProvider.OpenAI).llm.constructor.name,
    ).toBe("ChatGPTApi");
  });

  test("anthropic-format gateways resolve to a ClaudeApi subclass", () => {
    setCustomProviders([{ ...GATEWAY, format: "anthropic" }]);
    const api = getClientApi("My Gateway" as ServiceProvider);
    expect(api.llm.constructor.name).toBe("CustomAnthropicGatewayApi");
  });
});

describe("createCustomGatewayApi format selection", () => {
  test("defaults to OpenAICompatibleApi when format is absent", () => {
    expect(createCustomGatewayApi(GATEWAY).constructor.name).toBe(
      "OpenAICompatibleApi",
    );
  });

  test("returns OpenAICompatibleApi for openai format", () => {
    expect(
      createCustomGatewayApi({ ...GATEWAY, format: "openai" }).constructor
        .name,
    ).toBe("OpenAICompatibleApi");
  });

  test("returns ClaudeApi subclass for anthropic format", () => {
    expect(
      createCustomGatewayApi({ ...GATEWAY, format: "anthropic" }).constructor
        .name,
    ).toBe("CustomAnthropicGatewayApi");
  });

  test("anthropic gateway path joins base URL with the chat path", () => {
    const api = createCustomGatewayApi({
      ...GATEWAY,
      format: "anthropic",
      baseUrl: "https://gateway.example.com",
    });
    expect(api.path("v1/messages")).toBe(
      "https://gateway.example.com/v1/messages",
    );
  });

  test("anthropic gateway sends x-api-key and omits bearer auth", () => {
    const api = createCustomGatewayApi({
      ...GATEWAY,
      format: "anthropic",
      apiKey: "sk-ant-custom",
    });
    const headers = (api as { getChatHeaders(): Record<string, string> })
      .getChatHeaders();
    expect(headers["x-api-key"]).toBe("sk-ant-custom");
    expect(headers["anthropic-version"]).toBeTruthy();
    expect(headers["Authorization"]).toBeUndefined();
  });

  test("gemini gateways resolve to a GeminiProApi subclass", () => {
    expect(
      createCustomGatewayApi({ ...GATEWAY, format: "gemini" }).constructor
        .name,
    ).toBe("CustomGeminiGatewayApi");
  });

  test("gemini gateway path appends v1beta model path and alt=sse", () => {
    const api = createCustomGatewayApi({
      ...GATEWAY,
      format: "gemini",
      baseUrl: "https://gateway.example.com",
    }) as { path(p: string, s?: boolean): string };
    expect(
      api.path("v1beta/models/gemini-2.0-flash:streamGenerateContent", true),
    ).toBe(
      "https://gateway.example.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse",
    );
    expect(
      api.path("v1beta/models/gemini-2.0-flash:streamGenerateContent"),
    ).toBe(
      "https://gateway.example.com/v1beta/models/gemini-2.0-flash:streamGenerateContent",
    );
  });

  test("gemini gateway sends bearer + x-goog-api-key", () => {
    const api = createCustomGatewayApi({
      ...GATEWAY,
      format: "gemini",
      apiKey: "AIza-gemini",
    });
    const headers = (api as { getChatHeaders(): Record<string, string> })
      .getChatHeaders();
    expect(headers["Authorization"]).toBe("Bearer AIza-gemini");
    expect(headers["x-goog-api-key"]).toBe("AIza-gemini");
  });
});

describe("parseCustomProvidersImport", () => {
  test("parses a single gateway object", () => {
    const [p] = parseCustomProvidersImport(
      JSON.stringify({
        name: "LiteLLM",
        baseUrl: "http://localhost:4000",
        apiKey: "sk-123",
        format: "openai",
        models: ["gpt-4o", "claude-sonnet-4"],
      }),
    );
    expect(p.name).toBe("LiteLLM");
    expect(p.baseUrl).toBe("http://localhost:4000");
    expect(p.apiKey).toBe("sk-123");
    expect(p.format).toBe("openai");
    expect(p.models).toEqual(["gpt-4o", "claude-sonnet-4"]);
    expect(p.id).toBe("litellm");
  });

  test("parses an array and accepts field aliases", () => {
    const parsed = parseCustomProvidersImport(
      JSON.stringify([
        {
          name: "Proxy A",
          endpoint: "https://a.example.com/v1",
          api_key: "k1",
          models: "m1, m2",
        },
        { name: "Bad", baseUrl: "" },
        "not-an-object",
      ]),
    );
    expect(parsed).toHaveLength(1);
    expect(parsed[0].baseUrl).toBe("https://a.example.com/v1");
    expect(parsed[0].apiKey).toBe("k1");
    expect(parsed[0].models).toEqual(["m1", "m2"]);
  });

  test("generates name fallback and unique ids", () => {
    const parsed = parseCustomProvidersImport(
      JSON.stringify([
        { baseUrl: "https://one.example.com/v1" },
        { baseUrl: "https://two.example.com/v1" },
      ]),
      ["one-example-com"],
    );
    expect(parsed).toHaveLength(2);
    expect(parsed[0].name).toBe("one.example.com");
    expect(parsed[0].id).not.toBe("one-example-com");
    expect(parsed[1].id).not.toBe(parsed[0].id);
  });

  test("rejects invalid formats and keeps valid ones", () => {
    const parsed = parseCustomProvidersImport(
      JSON.stringify([
        { name: "A", baseUrl: "https://a.com", format: "anthropic" },
        { name: "B", baseUrl: "https://b.com", format: "bogus" },
      ]),
    );
    expect(parsed[0].format).toBe("anthropic");
    expect(parsed[1].format).toBeUndefined();
  });

  test("throws on invalid JSON", () => {
    expect(() => parseCustomProvidersImport("not json")).toThrow();
  });
});

describe("slugifyProviderId", () => {
  test("slugifies and dedupes", () => {
    expect(slugifyProviderId("My Gateway!", [])).toBe("my-gateway");
    expect(slugifyProviderId("My Gateway", ["my-gateway"])).toBe(
      "my-gateway-2",
    );
    expect(slugifyProviderId("", [])).toBe("gateway");
  });
});

describe("isValidCustomProviders", () => {
  test("false with no gateways", () => {
    expect(useAccessStore.getState().isValidCustomProviders()).toBe(false);
  });

  test("false when baseUrl is empty (api key alone is not enough)", () => {
    setCustomProviders([{ ...GATEWAY, baseUrl: "  " }]);
    expect(useAccessStore.getState().isValidCustomProviders()).toBe(false);
  });

  test("true with only a baseUrl — keyless endpoints are supported", () => {
    setCustomProviders([{ ...GATEWAY, apiKey: "" }]);
    expect(useAccessStore.getState().isValidCustomProviders()).toBe(true);
  });
});

describe("syncCustomProviderModels", () => {
  const gatewayModel = (name: string): LLMModel => ({
    name,
    available: true,
    sorted: 0,
    provider: {
      id: "my-gateway",
      providerName: "My Gateway",
      providerType: "custom",
      sorted: 100,
    },
  });

  const findEntry = (name: string) =>
    useAppConfig
      .getState()
      .models.find((m) => m.name === name && m.provider?.id === "my-gateway");

  test("upserts gateway models as available", () => {
    useAppConfig
      .getState()
      .syncCustomProviderModels([gatewayModel("llama3.2")]);
    expect(findEntry("llama3.2")?.available).toBe(true);
  });

  test("does not mark built-in models unavailable", () => {
    useAppConfig
      .getState()
      .syncCustomProviderModels([gatewayModel("llama3.2")]);
    const gpt4 = useAppConfig
      .getState()
      .models.find((m) => m.name === "gpt-4" && m.provider?.id === "openai");
    expect(gpt4?.available).toBe(true);
  });

  test("marks removed gateway models unavailable", () => {
    const store = useAppConfig.getState();
    store.syncCustomProviderModels([
      gatewayModel("llama3.2"),
      gatewayModel("qwen2.5"),
    ]);
    store.syncCustomProviderModels([gatewayModel("llama3.2")]);
    expect(findEntry("llama3.2")?.available).toBe(true);
    expect(findEntry("qwen2.5")?.available).toBe(false);
  });
});
