# Provider Inventory

**Repository:** NextGPT (`/workspaces/NextGPT`)
**Last updated:** current `main` — supersedes the Phase-0 audit snapshot.

This document inventories every AI provider integration: server-side
adapters under `src/providers/adapters/` (dispatched by
`src/app/api/[provider]/[...path]/route.ts`), client-side platform
classes under `src/app/client/platforms/`, and user-defined custom
gateways. For self-hosting env vars see `docs/guides/providers.md`.

---

## 1. Layout of provider code

### Client side — `src/app/client/platforms/`

Two shared base classes now back most providers; only genuinely
different protocols remain bespoke.

| Base class | File | Providers | Streaming style |
|---|---|---|---|
| `OpenAICompatibleApi` | `openai-compatible.ts` | 17 chat-completions providers + custom gateways | plain or `useThinkStream` SSE |
| `EventSourceCompatibleApi` | `event-source.ts` | iflytek, baidu, tencent | `fetchEventSource` + `requestAnimationFrame` text animation |
| bespoke | `openai.ts`, `anthropic.ts`, `google.ts`, `alibaba.ts`, `glm.ts` | OpenAI/Azure, Claude, Gemini, Qwen, ChatGLM | custom per protocol |
| factory | `custom.ts` | user-defined gateways | `OpenAICompatibleApi` / `CustomAnthropicGatewayApi` / `CustomGeminiGatewayApi` by `format` |

`OpenAICompatibleApi` config (`OpenAICompatibleConfig`) captures the
real per-provider variation: `apiPath`/`defaultBaseUrl`/`customUrl`/
`baseUrl` endpoint resolution, `useThinkStream`, `getTimeoutMs`,
`prepareMessage`/`filterMessages`, and `listModelsPath`+`providerInfo`
for live `GET {base}/models` listing. Provider files are ~30–40-line
configs plus `class XApi extends OpenAICompatibleApi`.

`EventSourceCompatibleApi` config (`EventSourceCompatibleConfig`)
captures: `chatPath`/`resolveUrl` (baidu's async `access_token`),
`prepareMessages` (baidu role rewrite + odd-count padding, tencent
system-role/vision rules), `buildPayload` (tencent `capitalizeKeys`),
`extractStreamDelta`/`extractMessage`, and error-mode flags
(`streamErrorMode`, `emptyResponseError`, `reportParseErrors`,
`checkNonStreamStatus`).

Bespoke classes keep their own implementations:
- `ChatGPTApi` (`openai.ts`) — OpenAI + Azure + DALL-E 3 + TTS + usage
- `ClaudeApi` (`anthropic.ts`) — messages API, tool-use streaming;
  headers via overridable `getChatHeaders()`
- `GeminiProApi` (`google.ts`) — generateContent API; headers via
  overridable `getChatHeaders()`
- `QwenApi` (`alibaba.ts`) — DashScope multimodal-generation API
- `ChatGLMApi` (`glm.ts`) — ChatGLM chat + image/video models

All implement `LLMApi` (`chat`, `speech`, `usage`, `models`) from
`src/app/client/api.ts`.

### Client contract — `src/app/client/api.ts`

| Export | Role |
|---|---|
| `LLMApi` | abstract contract (`chat`, `speech`, `usage`, `models`) |
| `ClientApi` | wraps an `LLMApi`; constructed with a `ModelProvider` or an injected `llm` (custom gateways) |
| `getClientApi(provider)` | resolves `ServiceProvider` → adapter; **custom gateway names resolve first** via `findCustomProvider` |
| `getProviderApiKey(providerName, store)` | per-provider key getter; custom gateways return their own `apiKey` |
| `getHeaders()` | common headers + auth header chosen by session `providerName` (`Authorization` Bearer, `api-key`, `x-api-key`, `x-goog-api-key`) |

### Custom providers (user-defined gateways)

`CustomProvider` (`access.ts`, persisted): `{id, name, baseUrl,
apiKey, format?, models[]}`. `format` is `"openai"` (default) |
`"anthropic"` | `"gemini"`. Requests go **browser-direct** — no
server proxy, so endpoints must allow CORS. Model discovery via the
settings "Fetch Models" button (format-aware: `/models`,
`/v1/models`, `/v1beta/models`) and JSON import/export.

### Server side — `src/app/api/` + `src/providers/adapters/`

The catch-all `src/app/api/[provider]/[...path]/route.ts` dispatches
to per-provider adapters in `src/providers/adapters/` (one file per
provider plus `common.ts`, `proxy.ts`, `proxy-policy.ts`). Tencent
additionally has a dedicated `src/app/api/tencent/route.ts`.
`src/server/auth.ts` injects system keys per `ModelProvider`.
`src/config/server.ts` declares `<NAME>_API_KEY` / `<NAME>_URL` env
vars for every built-in provider (see `docs/guides/providers.md`).

---

## 2. Provider table

Client class "via X" means `class XApi extends X` config subclass.

| Provider | Client adapter | Server adapter | Auth |
|---|---|---|---|
| OpenAI | `ChatGPTApi` (shared w/ Azure) | `openai.ts`, `azure.ts` | Bearer / `api-key` |
| Google Gemini | `GeminiProApi` | `google.ts` | `x-goog-api-key` |
| Anthropic Claude | `ClaudeApi` | `anthropic.ts` | `x-api-key` |
| Alibaba Qwen | `QwenApi` | `alibaba.ts` | Bearer |
| ChatGLM | `ChatGLMApi` | `glm.ts` | Bearer |
| Baidu Ernie | `ErnieApi` via `EventSourceCompatibleApi` | `baidu.ts` | key+secret; app-mode token query |
| ByteDance Doubao | via `OpenAICompatibleApi` | `bytedance.ts` | Bearer |
| Tencent Hunyuan | via `EventSourceCompatibleApi` | `tencent/route.ts` | SecretId/SecretKey signature |
| iFlytek Spark | via `EventSourceCompatibleApi` | `iflytek.ts` | `key:secret` |
| Moonshot | via `OpenAICompatibleApi` | `moonshot.ts` | Bearer |
| DeepSeek | via `OpenAICompatibleApi` | `deepseek.ts` | Bearer |
| xAI | via `OpenAICompatibleApi` | `xai.ts` | Bearer |
| SiliconFlow | via `OpenAICompatibleApi` | `siliconflow.ts` | Bearer |
| 302.AI | via `OpenAICompatibleApi` | `302ai.ts` | Bearer |
| OpenRouter | via `OpenAICompatibleApi` | `openrouter.ts` | Bearer |
| Groq | via `OpenAICompatibleApi` | `groq.ts` | Bearer |
| Together | via `OpenAICompatibleApi` | `together.ts` | Bearer |
| Fireworks | via `OpenAICompatibleApi` | `fireworks.ts` | Bearer |
| Novita | via `OpenAICompatibleApi` | `novita.ts` | Bearer |
| DeepInfra | via `OpenAICompatibleApi` | `deepinfra.ts` | Bearer |
| Mistral | via `OpenAICompatibleApi` | `mistral.ts` | Bearer |
| GitHub Models | via `OpenAICompatibleApi` | `githubmodels.ts` | Bearer (PAT or `GITHUB_TOKEN`) |
| Cerebras | via `OpenAICompatibleApi` | `cerebras.ts` | Bearer |
| SambaNova | via `OpenAICompatibleApi` | `sambanova.ts` | Bearer |
| NVIDIA NIM | via `OpenAICompatibleApi` | `nvidia.ts` | Bearer |
| Stability | — (image only, `sd/` components) | `stability.ts` | Bearer |
| Custom gateways | `custom.ts` factory | n/a (browser-direct) | per-format |

`ModelProvider` enum has 26 members (incl. Stability); `ServiceProvider`
covers the user-facing provider list. Model catalog lives in
`src/domain/models/index.ts` (`DEFAULT_MODELS`); several
OpenAI-compatible providers additionally list models live via
`listModelsPath`.

---

## 3. Auth method summary

`getHeaders()` picks the auth header from the **session's**
`modelConfig.providerName`: `Authorization: Bearer` (default),
`api-key` (Azure), `x-api-key` (Anthropic), `x-goog-api-key` (Google).
Baidu suppresses headers in Tauri app mode. Custom gateways bypass
`getHeaders()` entirely — each format subclass builds its own headers
(`x-api-key` for anthropic, Bearer/`x-goog-api-key` for gemini,
session-derived Bearer for openai).

`src/server/auth.ts` centralizes server-side access control:
`Authorization` parsing (`Bearer` / `ACCESS_CODE_PREFIX`), `CODE`
access-code check, `hideUserApiKey`, and per-`ModelProvider` system
key injection.

---

## 4. route.ts endpoints vs internal modules

- **Route endpoints:** `config/route.ts`, `[provider]/[...path]/route.ts`
  (catch-all dispatcher), `tencent/route.ts`, `artifacts/route.ts`,
  `webdav/[...path]/route.ts`, `upstash/[action]/[...key]/route.ts`.
- **Adapters (invoked by dispatcher):** everything in
  `src/providers/adapters/`.
- **Shared:** `common.ts` (`requestOpenai` helper), `auth.ts`
  (server auth), `proxy.ts` + `proxy-policy.ts` (generic forward
  proxy used by OpenAPI plugin tool calls).
