# Architecture Inventory

**Repository:** NextGPT

**Snapshot:** `main` at `42f8d3c` (2026-12-10)

**Purpose:** Current high-level directory and responsibility map. Previous audit line numbers and counts are historical; use this inventory as a guide, not as a substitute for tracing live imports.

## Repository root

The repository contains the Next.js application, static assets, Jest tests, architecture/user documentation, CI workflows, helper scripts, and the Tauri/Rust desktop shell. Key build and verification files are `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `next.config.mjs`, `tsconfig.json`, `jest.config.ts`, `jest.setup.ts`, and `.github/workflows/`.

The installed script surface includes `dev`, `build`, `export`, `lint`, `typecheck`, `test:ci`, and mask generation (`pnpm mask`). Generated output such as `.next/`, `out/`, and `src-tauri/target/` is not source inventory.

## Current `src/` map

| Path                 | Current responsibility                                                                                                                               |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`           | App Router entry points, API route handlers, application shell, remaining client API, UI, styles, utilities, icons, and a compatibility store barrel |
| `src/components/ui/` | Shared UI primitives and emoji/avatar picker components                                                                                              |
| `src/config/`        | Build/client/server configuration; server config is server-only                                                                                      |
| `src/constants/`     | Endpoint/path and other shared constants                                                                                                             |
| `src/domain/models/` | Model-domain definitions                                                                                                                             |
| `src/features/`      | Feature-owned components and stores (listed below)                                                                                                   |
| `src/i18n/`          | Locale dictionaries/resolution and prompt-mask data/build tooling                                                                                    |
| `src/lib/`           | Audio, cloud, crypto, desktop platform, and storage utilities                                                                                        |
| `src/providers/`     | Provider adapters and registry                                                                                                                       |
| `src/server/`        | Server authorization helper                                                                                                                          |

There is no tracked `src/shared/` directory in this snapshot. `src/app/` is not yet a thin route-only layer: the client API, some UI, store barrel, and utilities still live there.

### `src/app/` current contents

- Root: `layout.tsx`, `page.tsx`, `polyfill.ts`, `command.ts`, `typing.ts`, and `global.d.ts`.
- `api/`: route handlers for provider dispatch, config, artifacts, Tencent, WebDAV, Upstash, and Blob/KV storage; includes `storage/shared.ts`.
- `client/`: browser client contract/controller and 14 provider platform modules.
- `components/`: artifacts/exporter/MCP-market features, mask/plugin forms, layout, markdown/Mermaid, image-generation (`sd/`), and component barrel.
- `store/`: `index.ts` compatibility barrel; current feature stores are located under `src/features/`.
- `utils/`: remaining application helpers, persistence/sync utilities, and barrel.
- `styles/`, `icons/`, `lib/audio.ts`: global styles, icons, and a remaining audio helper.

### Feature-owned modules

| Feature path                 | Current files/areas                                     |
| ---------------------------- | ------------------------------------------------------- |
| `features/authentication/`   | `components/` and `store/access.ts`                     |
| `features/chat/`             | chat components and `store/chat.ts`                     |
| `features/image-generation/` | `store/sd.ts`; UI remains under `app/components/sd/`    |
| `features/mcp/`              | client, actions, types, logger, helpers, default config |
| `features/plugins/`          | `store/plugin.ts`                                       |
| `features/prompts/`          | `store/mask.ts`, `store/prompt.ts`                      |
| `features/realtime/`         | realtime chat/config components                         |
| `features/settings/`         | settings/model/TTS components and config/update stores  |
| `features/synchronization/`  | `store/sync.ts`                                         |
| `features/voice/`            | voice-print components                                  |

### Extracted infrastructure areas

- `src/components/ui/`: `ui-lib`, button, input range, emoji/avatar rendering, emoji picker.
- `src/config/`: `build.ts`, `client.ts`, `server.ts`.
- `src/domain/models/index.ts`.
- `src/i18n/locales/` and `src/i18n/masks/` (including `build.ts`).
- `src/lib/audio/`, `cloud/`, `crypto/`, `platform/desktop/`, and `storage/`.
- `src/providers/adapters/`: provider-specific modules and `common.ts`; `src/providers/registry/`.
- `src/server/auth.ts`.

Provider-facing code also remains in `src/app/client/platforms/`, so the presence of `src/providers/adapters/` does not prove the client adapters were migrated or removed. Treat the two as separate layers until their imports and responsibilities are verified.

## Other tracked areas

- `src-tauri/`: Tauri configuration, Rust application/backend, and desktop icons.
- `public/`: browser-served assets, PWA/service-worker files, public prompt/plugin/mask data, and plugin assets.
- `tests/`: Jest coverage grouped around API, client, MCP, models, stores, and utilities. Baseline at the recorded test run: 44 suites and 201 tests passed.
- `scripts/`: setup, development, and CI helpers.
- `docs/`: architecture, deployment, guides, FAQs, assets, and translations.

## Baseline cross-checks

On the recorded 2026-12-10 checkout, `pnpm typecheck`, `pnpm lint`, `pnpm test:ci`, `pnpm build`, and `pnpm export` completed successfully; lint and production builds emitted warnings. See `IMPROVEMENT_ROADMAP.md` for command-level outcomes. These results do not establish the current state of desktop checks, production Web Vitals, bundle budgets, security boundaries, or runtime behavior.

## Inventory limitations

This file summarizes major areas and avoids stale line numbers. The older `BOUNDARY_VIOLATIONS.md`, `DEPENDENCY_GRAPH.md`, `PROVIDER_INVENTORY.md`, `REFACTORING_PLAN.md`, and `UI_PERFORMANCE_PLAN.md` need focused revalidation before their specific findings or migration lists are treated as current.
