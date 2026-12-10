# Project Structure

This guide reflects the checked-out tree after the feature and platform extractions visible on `main` at `42f8d3c`. It describes current locations; older migration plans are historical unless revalidated against the source.

## Repository layout

```text
.
├── docs/architecture/       # Architecture inventories, plans, and audits
├── public/                  # Static assets, PWA files, prompt/plugin data
├── scripts/                 # Development, setup, and CI helpers
├── src/
│   ├── app/                 # Next App Router, API routes, remaining client code
│   ├── components/ui/       # Shared UI primitives and emoji picker
│   ├── config/              # Build, client, and server configuration
│   ├── constants/           # Provider-independent constants and endpoint paths
│   ├── domain/models/       # Domain model definitions
│   ├── features/            # Feature components and feature-owned stores
│   ├── i18n/                # Locale dictionaries and mask definitions/codegen
│   ├── lib/                 # Audio, cloud, crypto, platform, and storage utilities
│   ├── providers/           # Provider adapters and registry
│   └── server/              # Server-side authorization helper
├── src-tauri/               # Tauri desktop shell and Rust backend
└── tests/                   # Jest unit and integration tests
```

## Current source boundaries

### `src/app/` — routes and remaining application shell

- `layout.tsx`, `page.tsx`, `polyfill.ts`, `command.ts`, `typing.ts`, and `global.d.ts` are the App Router and application entry points.
- `api/` contains actual route handlers for provider dispatch, config, artifacts, Tencent, WebDAV, Upstash, and storage (Blob/KV). `storage/shared.ts` is a route helper. Provider implementations are no longer colocated here.
- `client/` retains the browser API contract, controller, and provider platform adapters. Separate server/provider adapter modules are under `src/providers/adapters/`; do not treat these as interchangeable without tracing their callers.
- `components/` retains application-specific artifacts/exporter/MCP-market UI, forms for masks/plugins, layout, markdown/Mermaid, and image-generation UI (`sd/`). Authentication, chat, settings, realtime, and voice UI have feature-owned locations.
- `store/index.ts` remains as a compatibility barrel; most store implementations are feature-owned.
- `utils/` retains app-specific helpers and persistence/sync utilities. Audio, crypto, desktop platform, storage, and cloud helpers have moved under `src/lib/`.
- Global styles and SVG/image assets remain in `styles/` and `icons/`.

### Feature modules

| Feature                      | Current contents                                                  |
| ---------------------------- | ----------------------------------------------------------------- |
| `features/authentication/`   | Authentication and new-chat components; access store              |
| `features/chat/`             | Chat, chat-list, search, message selector, error UI, chat store   |
| `features/image-generation/` | Image-generation store; UI remains in `src/app/components/sd/`    |
| `features/mcp/`              | MCP client, actions, schemas, logger, helpers, and default config |
| `features/plugins/`          | Plugin store                                                      |
| `features/prompts/`          | Mask and prompt stores                                            |
| `features/realtime/`         | Realtime chat and configuration components                        |
| `features/settings/`         | Settings/model/TTS components and config/update stores            |
| `features/synchronization/`  | Sync store                                                        |
| `features/voice/`            | Voice-print components                                            |

Feature extraction is partial: route entry points and some app-wide components/stores/utilities remain under `src/app/`. A feature directory is not automatically server-only or client-only; inspect its directives and imports.

### Shared and infrastructure modules

- `src/components/ui/`: shared UI library, button/input-range, emoji avatar and lazily loaded emoji picker.
- `src/config/`: `build.ts`, `client.ts`, and `server.ts`. `server.ts` contains server configuration and must not enter a client bundle.
- `src/constants/`: endpoints, paths, repo metadata, templates, TTS, vision, and the constants barrel. Provider/model definitions are also represented in extracted modules; inspect current exports before relocating or duplicating them.
- `src/domain/models/`: model-domain definitions.
- `src/i18n/locales/` and `src/i18n/masks/`: locale dictionaries/resolution and mask data/build script. The `pnpm mask` script points to `src/i18n/masks/build.ts`.
- `src/lib/`: `audio/`, `cloud/`, `crypto/`, `platform/desktop/`, and `storage/` utilities.
- `src/providers/adapters/` and `src/providers/registry/`: server/provider-facing adapters and registry.
- `src/server/auth.ts`: shared server-side authorization helper.
- There is no tracked `src/shared/` module in the current tree; shared UI currently lives in `src/components/ui/`.

## Configuration and commands

`tsconfig.json` maps `@/*` to `src/*`; Jest applies the same mapping. The package scripts include `dev`, `build`, `export`, `lint`, `typecheck`, `test:ci`, and `mask`. The current declared toolchain is Next.js 14, React 18, TypeScript 5.2, Jest 29, ESLint 8, pnpm 12, and Tauri 2; refer to `package.json` for exact ranges.

## Current architecture questions (not assumptions)

- Trace whether client API adapters under `src/app/client/platforms/` and provider modules under `src/providers/adapters/` have overlapping responsibilities before consolidating them.
- Re-check barrel-induced dependency cycles after the store moves; `src/app/store/index.ts` and `src/app/utils/index.ts` still exist.
- Review provider key persistence, public config serialization, proxy destinations, and route authorization in the security phase. The existence of a client-side key store or generic proxy is a review lead, not by itself a confirmed vulnerability.
- Re-run the architecture, dependency, and provider inventories before using historical line numbers or claiming a boundary violation.
