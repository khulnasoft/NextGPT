# AI Providers & Custom Gateways

How to configure built-in providers for self-hosting, and how to add
user-defined OpenAI-compatible gateways.

## How requests are routed

- **Built-in providers** — the browser calls the local `/api/<provider>`
  proxy, which forwards to the upstream API using the server-side env
  key (`<NAME>_API_KEY`) or the key entered in Settings → Access.
  The `useCustomConfig` toggle instead sends requests **directly from
  the browser** to the URL stored in settings.
- **Custom providers** (user-defined gateways) — always called
  **directly from the browser** to the configured base URL. No server
  proxy or server-side key storage is involved, so the endpoint must
  allow cross-origin browser requests (CORS). This also makes local
  servers (Ollama, LM Studio, vLLM, LiteLLM) work out of the box.

## Built-in providers (env vars)

Set `<NAME>_API_KEY` to enable a provider server-side. Every provider
also accepts an optional `<NAME>_URL` override for the upstream base
URL. `GITHUB_MODELS_API_KEY` falls back to `GITHUB_TOKEN`.

| Provider | Key env | URL env (default upstream) |
|---|---|---|
| OpenAI | `OPENAI_API_KEY` (+ `OPENAI_ORG_ID`) | `BASE_URL` |
| Azure | `AZURE_API_KEY` + `AZURE_URL`, `AZURE_API_VERSION` | — |
| Anthropic | `ANTHROPIC_API_KEY` | `ANTHROPIC_URL` |
| Google | `GOOGLE_API_KEY` | `GOOGLE_URL` |
| DeepSeek | `DEEPSEEK_API_KEY` | `DEEPSEEK_URL` |
| xAI | `XAI_API_KEY` | `XAI_URL` |
| Moonshot | `MOONSHOT_API_KEY` | `MOONSHOT_URL` |
| SiliconFlow | `SILICONFLOW_API_KEY` | `SILICONFLOW_URL` |
| 302.AI | `AI302_API_KEY` | `AI302_URL` |
| ChatGLM | `CHATGLM_API_KEY` | `CHATGLM_URL` |
| Alibaba | `ALIBABA_API_KEY` | `ALIBABA_URL` |
| ByteDance | `BYTEDANCE_API_KEY` | `BYTEDANCE_URL` |
| Baidu | `BAIDU_API_KEY` (+ secret in settings) | `BAIDU_URL` |
| Tencent | `TENCENT_API_KEY` | `TENCENT_URL` |
| iFlytek | `IFLYTEK_API_KEY` | `IFLYTEK_URL` |
| Stability (images) | `STABILITY_API_KEY` | `STABILITY_URL` |
| OpenRouter | `OPENROUTER_API_KEY` | `OPENROUTER_URL` |
| Groq | `GROQ_API_KEY` | `GROQ_URL` |
| Together | `TOGETHER_API_KEY` | `TOGETHER_URL` |
| Fireworks | `FIREWORKS_API_KEY` | `FIREWORKS_URL` |
| Novita | `NOVITA_API_KEY` | `NOVITA_URL` |
| DeepInfra | `DEEPINFRA_API_KEY` | `DEEPINFRA_URL` |
| Mistral | `MISTRAL_API_KEY` | `MISTRAL_URL` |
| GitHub Models | `GITHUB_MODELS_API_KEY` or `GITHUB_TOKEN` | `GITHUB_MODELS_URL` |
| Cerebras | `CEREBRAS_API_KEY` | `CEREBRAS_URL` |
| SambaNova | `SAMBANOVA_API_KEY` | `SAMBANOVA_URL` |
| NVIDIA NIM | `NVIDIA_API_KEY` | `NVIDIA_URL` |

### Free tiers

Google AI Studio, Groq, Mistral, ChatGLM, GitHub Models, Cerebras,
SambaNova, NVIDIA NIM, and OpenRouter `:free` model variants all offer
free tiers — just register and paste the key. SambaNova and NVIDIA
reject browser-direct requests, so they must be used as built-in
providers (through the `/api` proxy), not as custom gateways.

### Other useful env vars

- `CUSTOM_MODELS` — comma-separated model DSL (see below)
- `DEFAULT_MODEL`, `VISION_MODELS`, `DISABLE_GPT4`
- `HIDE_USER_API_KEY=1` — hide the per-user API key inputs
- `CODE` — access code gate
- `PROXY_URL` — upstream proxy for the server-side fetches

## Custom models DSL

`CUSTOM_MODELS` (env) or Settings → Access → Custom Model accepts a
comma-separated list:

- `model-name` — add a model
- `model-name@ProviderName` — file it under a provider group
- `model-name=Display Name` — custom label
- `+model` / `-model` — force enable / disable; `all` — wildcard

## Custom providers (user-defined gateways)

Settings → Access → **Custom Providers** → *Add Provider*:

| Field | Notes |
|---|---|
| Name | Becomes the provider group in the model picker |
| Endpoint | OpenAI-compatible base URL incl. version path, e.g. `https://api.example.com/v1`. Scheme optional; `localhost`/`127.x` auto-gets `http://` |
| Protocol | `OpenAI-compatible` (chat-completions), `Anthropic` (messages API, `x-api-key`), or `Gemini` (generateContent API, Bearer + `x-goog-api-key`). Anthropic/Gemini formats take the API **root** URL, e.g. `https://api.anthropic.com` or `https://generativelanguage.googleapis.com` |
| API Key | Optional for OpenAI format — keyless endpoints (Ollama, LM Studio, Pollinations) work without one |
| Models | Comma-separated model IDs, or use **Fetch Models** to pull `{endpoint}/models` |

Requests go browser → gateway directly, using the selected wire
protocol. Gateways are stored in the persisted access store on the
client only.

**Import/Export** — the section header has Export (copies all gateways
as JSON to the clipboard) and Import (paste a single gateway object or
an array; accepts `baseUrl`/`base_url`/`endpoint`, `apiKey`/`api_key`,
and `models` as array or comma string) buttons for sharing gateway
configs between installs.

### Examples

- Ollama: `http://localhost:11434/v1`, no key
- LM Studio: `http://localhost:1234/v1`, no key
- OpenRouter-style aggregator: `https://openrouter.ai/api/v1` + key
- Pollinations: `https://text.pollinations.ai/openai`, no key

### Limitations

- OpenAI chat-completions, Anthropic messages, and Gemini
  generateContent formats
- Endpoint must allow browser CORS (use a built-in provider slot or a
  local reverse proxy otherwise)
- API keys are stored client-side (same as all built-in provider keys)
