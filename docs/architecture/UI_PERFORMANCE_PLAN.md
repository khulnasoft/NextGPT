# UI Performance Improvement Plan

**Repository:** NextGPT (`/vercel/share/v0-project`)
**Audit type:** Analysis plus incremental implementation; progress recorded in §0.1
**Stack:** Next.js 14 App Router, React 18, Zustand 4 (persist + IndexedDB), TypeScript 5.2, Tauri desktop export

This plan is layered on top of `docs/architecture/REFACTORING_PLAN.md` and `PROJECT_STRUCTURE.md`. It prioritizes work by expected user-visible impact per unit of risk: first stop unnecessary React work during streaming, then reduce re-render fan-out, then cut initial JavaScript, then tighten background loops and startup.

---

## 0. Baseline and measurement caveat

The existing `.next` output in this workspace is a **development** build (`eval-source-map`), so its raw chunk sizes are useful only as relative signal, not as final transfer sizes. No production Lighthouse/Profiler trace was available at audit time. Phase P0 must establish a reproducible baseline before the other phases are judged.

Available commands (`package.json`):

| Command | Purpose |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build` | Standalone/web production build |
| `pnpm export` | Static export used by Tauri (`src-tauri/tauri.conf.json`) |
| `pnpm lint` / `pnpm typecheck` | ESLint / `tsc --noEmit` |
| `pnpm test:ci` | Jest CI run |

Note: `next.config.mjs:9-14` ignores ESLint and TypeScript errors during builds, and CI (`.github/workflows/test.yml`) runs only `pnpm test:ci`. Bundle/config changes therefore need explicit local `lint`, `typecheck`, `build`, and `export` verification.

---

## 0.1 Implementation progress

First tranche implemented (P1/P2 partial):

- `src/features/chat/store/chat.ts`: streamed chunks are batched to ~33 ms and flushed on finish/error; session/message writes are immutable and targeted via `updateTargetMessage`; `updateTargetSession`/`updateMessage` no longer mutate prior state.
- `src/features/chat/components/chat.tsx`: the context bubble is now built inside the memo instead of mutating it during render.
- `src/features/chat/components/chat-list.tsx`: scalar selectors replace the unstable tuple selector; `ChatItem` is memoized with stable handlers and memoized date formatting.
- `src/app/components/markdown/markdown.tsx`: remark/rehype plugin arrays and component map are hoisted to module scope; `Markdown` is memoized.
- `src/app/components/layout/sidebar.tsx`: hotkey listener is bound once.
- `tests/store/chat-store-updates.test.ts`: regression tests for immutable session/message updates.

Verification after this tranche:

- `pnpm lint` — exit 0, warnings only (unchanged set).
- `pnpm typecheck` — pass.
- `pnpm test:ci` — 41 suites / 193 tests pass.
- `pnpm build` — pass; `/` First Load JS **921 kB**.
- `pnpm export` — pass; `/` First Load JS **2.19 MB** (single chunk, confirming F6).

Second tranche implemented (P3 partial):

- Mermaid moved to `src/app/components/markdown/mermaid.tsx` and loaded with `next/dynamic` only when a diagram block is detected.
- `heic2any` converted from synchronous `require` to a branch-local `await import` in `src/app/utils/chat.ts` (also avoids a duplicate file read for HEIC uploads).
- `RealtimeChat` and `ExportMessageModal` are dynamically imported from `src/features/chat/components/chat.tsx`; `Voice` is now a type-only import.
- Emoji picker split into `src/components/ui/emoji-picker.tsx`; avatars now render a lightweight `<img>` instead of importing `emoji-picker-react` on the home/chat path.
- `next.config.mjs` no longer disables module concatenation for all builds; chunk collapsing remains scoped to export mode.

Verification after the second tranche:

- `pnpm lint` — exit 0, warnings only (one new `<img>` warning from the avatar renderer).
- `pnpm typecheck` — pass.
- `pnpm test:ci` — 41 suites / 193 tests pass.
- `pnpm build` — pass; `/` First Load JS **496 kB** (down from 921 kB), page size **403 kB** (down from 827 kB).
- `pnpm export` — pass; `/` First Load JS **2.18 MB** (still one chunk by design, confirming the remaining F6 constraint for desktop).

Third tranche implemented (P2/P4 partial):

- `src/features/chat/components/chat.tsx`: message rows are now a module-scope `React.memo` component (`ChatMessageRow`); the inline row markup and repeated `getMessageImages`/`getMessageTextContent` calls were removed. Row callbacks are stable `useCallback`s that read live state via `useChatStore.getState()`/`useAccessStore.getState()`.
- `chat.tsx`: `ChatView` subscribes to scalar `lastInput`/`currentSessionIndex` selectors and the current session object instead of the whole chat store; paste/keyboard effects no longer depend on the store snapshot.
- `src/app/components/markdown/markdown.tsx`: `PreCode` and `CustomCode` use boolean selectors instead of whole-store/whole-config subscriptions; the artifact effect declares its debounced callback dependency.
- `src/app/components/features/mcp-market.tsx`: 1 s status polling skips identical status updates instead of re-rendering every tick.
- `src/features/realtime/components/realtime-chat.tsx` and `src/features/voice/components/voice-print.tsx`: audio frequency data now flows through a ref/getter to the canvas loop; no per-frame React state updates.

Verification after the third tranche:

- `pnpm lint` — exit 0, warnings only.
- `pnpm typecheck` — pass.
- `pnpm test:ci` — 41 suites / 193 tests pass.
- `pnpm build` — pass; `/` First Load JS **496 kB**, page size **403 kB** (unchanged).
- `pnpm export` — pass; `/` First Load JS **2.18 MB** (unchanged single chunk).

Fourth tranche implemented (P2.1/P2.4/P2.5/P4.7 partial):

- `src/features/chat/components/chat.tsx`: the user-input preview bubble is rendered as a separate memoized row, keeping typing out of the paginated message-array memo; scroll metrics are updated from rAF-coalesced scroll/resize events instead of render-time DOM reads; scroll pagination and state updates are batched into that frame. The session maintenance effect now skips no-op updates, preventing a render loop with immutable session replacement.
- `useScrollToBottom` now has explicit effect dependencies, while message-count-driven auto-scroll remains a separate effect.
- `public/serviceWorkerRegister.js`: removed automatic reloads after first install and controller changes so a new worker no longer interrupts the current session with a forced reload.

Verification after the fourth tranche:

- `pnpm lint` — exit 0, existing warnings only.
- `pnpm typecheck` — pass.
- `pnpm test:ci` — 41 suites / 193 tests pass.
- `pnpm build` — pass.
- `pnpm export` — pass (run before the final no-op session-maintenance guard; that guard was subsequently covered by typecheck, lint, and tests).
- Browser smoke check — chat mounted without the update-depth error; filling the composer showed the preview bubble independently of the message array.
- Development-only Web Vitals smoke sample: TTFB 65 ms, FCP 104 ms, LCP 1,112 ms, CLS 0.0011. This is not the cold-cache production Lighthouse baseline required by P0.

Fifth tranche implemented (P1.5/P1.6/P2.6/P2.8 partial):

- `src/features/chat/components/chat.tsx`: `Chat` now selects only the active session id; `ChatActions` selects scalar model/config fields and stable actions instead of whole stores; `ChatView` narrows config/access/prompt subscriptions with field selectors and `useShallow`; `useSubmitHandler` selects only `submitKey`.
- `src/app/components/layout/home.tsx`: `Screen`, `useSwitchTheme` and `useLoadData` subscribe only to the fields they read, so config edits no longer re-render the whole route tree.
- `src/app/utils/hooks.ts`: `useAllModels` subscribes to the four model-related fields instead of two whole stores.
- `src/app/command.ts`: URL commands are read from a ref, so an unstable `commands` object no longer re-runs the effect on every render.
- `src/app/components/markdown/markdown.tsx`: streamed markdown content is deferred with `useDeferredValue`; code-fold measurement is coalesced into one `requestAnimationFrame`; the streaming-to-done markdown remount key was removed.
- `chat.tsx`: textarea auto-grow measurement is trailing-only; store selectors no longer call the state-mutating `currentSession()` during render.
- `tests/utils/performance-renders.test.tsx`: regression test for the URL-command effect stability.

Verification after the fifth tranche:

- `pnpm lint` — exit 0, existing warnings only.
- `pnpm typecheck` — pass.
- `pnpm test:ci` — 43 suites / 197 tests pass.
- `pnpm build` — pass; `/` First Load JS **497 kB**, page size **403 kB**.
- `pnpm export` — pass; `/` First Load JS **2.18 MB** (unchanged single chunk).

Sixth tranche implemented (P0 UX/accessibility, P1.5/P1.7/P4.1/P4.4 partial, P5 partial):

- Mobile navigation drawer in `src/app/components/layout/home.tsx` and `home.module.scss`: opaque semantic surface, scrim, modal semantics, `inert` background content, focus trap, Escape/close/scrim dismissal, and route-aware close/reopen. At 390 × 844 the drawer is now `min(86vw, 360px)` and no longer shows chat content through the surface.
- `src/app/styles/globals.scss`: removed the global `:focus-visible { outline: none }` suppression and added a theme-aware focus-ring token. Removed local outline suppression from the shared button, modal input, chat composer, markdown anchors, and TTS search field. Added semantic surface/text/border/status/focus/scrim tokens plus radius and spacing scales for incremental migration.
- `src/app/components/layout/sidebar.tsx`: scalar config/chat-store selectors replace whole-store subscriptions. Sidebar drag now updates `--sidebar-width` directly and commits to persistence once on pointer-up instead of deep-cloning the store every ~20 ms.
- `src/app/layout.tsx`: Noto Sans is linked from `<head>` with preconnect instead of being appended after hydration; only weights 400/600/700 are requested. The `loadAsyncGoogleFont` effect was removed from `home.tsx`.
- `src/app/components/features/mcp-market.tsx`: status polling pauses while the tab is hidden, backs off to 10 s when unchanged, resets on change, and avoids duplicate state updates.
- `.github/workflows/test.yml`: CI now runs `pnpm typecheck` and `pnpm lint` explicitly before Jest.

Verification after the sixth tranche:

- `pnpm lint` — exit 0, existing warnings only.
- `pnpm typecheck` — pass.
- `pnpm test:ci` — 48 suites / 216 tests pass.
- `pnpm build` — pass; `/` First Load JS **493 kB**, page size **399 kB**.
- Local Chrome check at 390 × 844: drawer width **335.4 px**, dark drawer background **rgb(22, 27, 34)** (opaque), scrim **rgba(1, 4, 9, 0.65)**, `#app-body` carries `inert`, focus lands on the Close button, and closing navigates to `#/chat` with `inert` removed.
- Production build was recorded locally. Cold-cache production Web Vitals, bundle-analyzer output, stream render counts, and IndexedDB write counts are still required by P0 and are not yet claimed.

Seventh tranche implemented (P2.2 first-run state):

- `src/features/chat/components/chat.tsx`: empty chats no longer overwrite the greeting with `Locale.Error.Unauthorized`. Instead, an unauthorized empty session renders a compact setup notice above the transcript with **Configure provider** (`/#/settings`) and **Enter access code** (`/#/auth`) actions. The notice disappears once a message exists or the session becomes authorized. The greeting stays neutral and the transcript carries no configuration error.
- `src/features/chat/components/chat.module.scss`: setup-notice styles use the shared semantic surface/border/radius/spacing/focus tokens and collapse to tighter margins below 600 px.
- `src/i18n/locales/en.ts` and `src/i18n/locales/cn.ts`: added `Home.Setup` strings. Other locales fall back through the existing partial-locale merge.

Verification after the seventh tranche:

- `pnpm lint` — exit 0, existing warnings only.
- `pnpm typecheck` — pass.
- `pnpm test:ci` — 48 suites / 216 tests pass.
- `pnpm build` — pass; `/` First Load JS **493 kB**, page size **399 kB**.
- Local Chrome check at 390 × 844 and 1280 × 860: the setup notice renders with both actions, the transcript no longer contains the unauthorized error, and the desktop notice and chat body do not overlap. The mobile drawer and focus-ring checks from the sixth tranche continue to pass.

Eighth tranche implemented (P2.9, P4.5, P4.6):

- `src/features/chat/components/message-selector.tsx`: replaced whole-store `useChatStore()`/`useAppConfig()` and render-time `currentSession()` with scalar selectors (`sessions[currentSessionIndex]`, `avatar`). Rows are now a memoized `MessageSelectorRow` with memoized date/text formatting and a stable toggle handler, so selection changes re-render only affected rows. Search results are derived with `useMemo` instead of state updated per keystroke. `useMessageSelector` now uses a functional state update (stable callback, no stale `selection` closure). `src/features/chat/components/chat-list.tsx`: stable `onDragEnd` callback, memoized count label, and stable row click/delete handlers in the memoized `ChatItem`.
- `src/features/mcp/enabled-client.ts`: new `getMcpEnabledOnce()` shares one in-flight MCP-enabled server-action request between Home and the sidebar (previously two requests for the same static flag) and clears its cache on failure. Covered by `tests/mcp/mcp-enabled-once.test.ts`.
- `src/app/components/layout/home.tsx`: model-list loading and MCP client initialization are deferred to browser idle time (`requestIdleCallback` with a 2 s timeout, `setTimeout` fallback), so they no longer compete with hydration/first paint. The access-config fetch stays immediate because authorization depends on it.
- Analytics opt-in: removed the hard-coded default GA ID (`G-89WN60ZK2E`) from `src/constants/paths.ts`; `src/config/server.ts` now uses `gaId: process.env.GA_ID` only (`GA_ID` added to the `ProcessEnv` interface). `src/app/layout.tsx` already rendered Google Analytics/Tag Manager only when an ID is configured, so third-party analytics now load only on explicit deployment opt-in.

Verification after the eighth tranche:

- `pnpm lint` — exit 0, 8 pre-existing warnings, no new warnings.
- `pnpm typecheck` — pass.
- `pnpm test:ci` — 49 suites / 218 tests pass (2 new MCP dedup tests).
- `pnpm build` — pass; `/` First Load JS **493 kB**, page size **399 kB**.
- `pnpm export` — pass; `/` First Load JS **2.18 MB** (unchanged single chunk).
- Local Chrome checks: mobile drawer, focus ring, and first-run setup notice from tranches 6–7 still pass; the export modal renders the refactored `MessageSelector`; served HTML contains no Google Tag Manager/Analytics script when `GA_ID` is unset.

Ninth tranche implemented (P0.2/P0.4, P5 bundle budgets):

- `scripts/bundle-baseline.mjs`: measures the `/` route from a standalone `pnpm build` — raw initial JS bytes (build-manifest `rootMainFiles` + app-build-manifest `/layout` + `/page`), largest initial chunk, top-10 chunks, and a scan that fails if code from lazily loaded features (`mermaid`, `heic2any`, `emoji-picker`, `rt-client` realtime audio, `html-to-image`) appears in initial chunks. Modes: default/`pnpm bundle:report` (report, `--json` supported) and `pnpm bundle:check` (exit 1 on budget/marker violation, exit 2 when no build output exists).
- `scripts/bundle-budgets.json`: initial-JS budget **1,850,000 bytes** and largest-chunk budget **620,000 bytes** (raw), ~10% headroom over the measured baseline below. Adjust only with a recorded measurement.
- CI (`.github/workflows/test.yml`) now also runs `pnpm build` + `pnpm bundle:check`, so bundle regressions fail CI. The export/Tauri build is excluded from the gate (single chunk by design) and continues to be measured separately.
- P0.1 (React Profiler streaming trace) and P0.3 (cold-cache production Lighthouse) are still outstanding and are **not** claimed; the baseline table in §4 records bundle numbers only until those traces exist.

Verification after the ninth tranche:

- `pnpm bundle:report` on a fresh standalone build — initial JS **1,691,352 bytes** (11 files, raw), largest chunk **565,030 bytes** (`app/page-*.js`), 0 forbidden markers in initial chunks.
- `pnpm bundle:check` — pass (exit 0). Negative checks verified: a 1-byte budget file exits 1 listing both violations; a missing `.next` dir exits 2 with a “run pnpm build” hint.
- `pnpm lint` / `pnpm typecheck` / `pnpm test:ci` — unchanged from the eighth tranche (no source changes in this tranche besides CI/scripts).

Tenth tranche implemented (P3.7 core-route leaf imports, P3.8 config):

- Core route files no longer import the wide barrels (`@/app/utils`, `@/app/store`): leaf imports in `src/app/components/layout/home.tsx`, `sidebar.tsx`, `src/app/components/markdown/markdown.tsx`, `src/features/chat/components/chat.tsx`, `chat-list.tsx`, and `message-selector.tsx` (e.g. `useChatStore` from `@/features/chat/store/chat`, `useMobileScreen`/`copyToClipboard` from `@/app/utils/dom`, `isVisionModel` from `@/app/utils/model-detect`). The barrels remain for non-core callers, but the initial route graph no longer evaluates unrelated utility/store modules through them. Non-core barrel imports (platforms, settings, SD, forms) are unchanged.
- `next.config.mjs`: removed `experimental.forceSwcTransforms` and deleted `.babelrc` (its only content was a browserslist preset-env). With no Babel config in the repo, Next.js and Jest (via `next/jest`) both use SWC by default, so transform behavior is unambiguous. `LimitChunkCountPlugin` stays scoped to export/`DISABLE_CHUNK` (unchanged from tranche 2; `concatenateModules: false` was already removed).

Verification after the tenth tranche:

- `pnpm typecheck` — pass. `pnpm lint` — exit 0, 8 pre-existing warnings. `pnpm test:ci` — 49 suites / 218 tests pass (confirms the SWC Jest transform works without `.babelrc`).
- `pnpm build` — pass; `/` First Load JS **493 kB**, raw initial JS **1,691,117 bytes** (was 1,691,352; −235 B — webpack already tree-shook the barrels, so the win is removing side-effect evaluation risk rather than size), largest chunk 564,795 B, `pnpm bundle:check` passes.
- `pnpm export` — pass; `/` First Load JS **2.18 MB** (unchanged single chunk; `bundle:check` correctly rejects export output, which is why CI gates the standalone build only).
- Browser smoke (dev server, 1280 × 860): app renders identically with the setup notice; no module-init errors from the leaf-import changes.

Remaining work: P0.1/P0.3 profiling traces, P3.6 (locale code-splitting), P3.9 (markdown/highlight CSS into the markdown chunk, KaTeX fonts), P4.8 (image optimization), settings information architecture. P1, P2.1-P2.9, P3.1-P3.5/P3.7/P3.8, P4.1-P4.7, P0.2/P0.4/P5 (bundle) and the P0 accessibility fixes are recorded above as implemented.


---

## 1. Findings (impact-ranked)

### F1 — Streaming writes the whole persisted store per token — **critical**
`src/features/chat/store/chat.ts:468-476` mutates the bot message and calls `updateTargetSession` for every `onUpdate` chunk; `chat.ts:486-501` does the same for tool events. `chat.ts:811-820` mutates the session in place and calls `set(() => ({ sessions }))` with the same array reference. Because `createPersistStore` wires every `set` to IndexedDB (`src/app/utils/store.ts:37,44-77`), each token triggers subscriber notification plus a full JSON serialization/write of all sessions. There is no throttling or batching.

### F2 — Whole-store subscriptions cause broad re-render fan-out — **high**
No `useShallow`/`useShallow` equivalent is used anywhere, and there are ~21 `useChatStore()` and ~20 `useAppConfig()` call sites without selectors, including hot components (`src/features/chat/components/chat.tsx:999-1001,2175`, `src/app/components/markdown/markdown.tsx:80-81,102,177-179`, `src/app/components/layout/sidebar.tsx:232`). `src/features/chat/components/chat-list.tsx:106-114` uses a tuple selector that returns a fresh array on every store change, so it always re-renders. One token update therefore re-renders the chat view, sidebar, settings, and every `PreCode`/`CustomCode` in every message.

### F3 — Chat render pipeline is unstable and does layout work during render — **high**
- `chat.tsx:1356-1391`: `renderMessages` depends on `userInput`, so every keystroke rebuilds the array and invalidates the memoized `messages` slice (`chat.tsx:1403-1409`).
- `chat.tsx:1340-1353`: the memoized `context` array is mutated via `context.push(...)` during render.
- `chat.tsx:1012-1027`: `scrollHeight` and `getBoundingClientRect()` are read during render.
- `chat.tsx:1411-1431`: one scroll event calls up to three state setters.
- `chat.tsx:478-482`: `useScrollToBottom`'s auto-scroll effect has no dependency array, so it runs after every render.
- Message rows, `ChatAction`, and `ChatItem` are inlined/unchained by `React.memo` (`chat.tsx:1790-2047`; `chat-list.tsx:23-103`); `getMessageImages`/`getMessageTextContent` are recomputed multiple times per row.

### F4 — Markdown is fully re-parsed per token — **high**
`src/app/components/markdown/markdown.tsx:270-317` runs the full `react-markdown` + remark/rehype/KaTeX/highlight stack with freshly allocated `remarkPlugins`, `rehypePlugins`, and `components` objects on every content change. Only the inner `MarkdownContent` is memoized (`markdown.tsx:319`); the `Markdown` wrapper (`markdown.tsx:321-352`) is not. `PreCode` reads `scrollHeight` and sets state on children changes (`markdown.tsx:187-193`).

### F5 — Heavy optional features are in the initial/near-initial graph — **high**
- Mermaid is statically imported (`markdown.tsx:10`) even though it is only needed when a `code.language-mermaid` block exists; its dev chunk family is ~23 MB raw.
- `emoji-picker-react` is statically imported by `src/components/ui/emoji.tsx:1-5` and reaches the initial sidebar/home path through `Avatar` (`src/components/ui/ui-lib.tsx:26`, `src/app/components/layout/sidebar.tsx:32`). `lazyLoadEmojis` (`emoji.tsx:37`) only defers emoji images, not the package.
- `heic2any` is loaded via synchronous `require` in `src/app/utils/chat.ts:54-67`, so it ships with the chat utility graph.
- `RealtimeChat` / `rt-client` is statically imported by `src/features/chat/components/chat.tsx:125` although realtime is opt-in (`chat.tsx:845-848`).
- `html-to-image` is statically imported by `src/app/components/features/exporter.tsx:34`, reached from chat (`chat.tsx:116`).

### F6 — Webpack config can collapse all code splitting — **high for export/desktop**
`next.config.mjs:4-5,21-25` enables `LimitChunkCountPlugin({ maxChunks: 1 })` for `DISABLE_CHUNK` or `BUILD_MODE=export`; `package.json:14` and `src-tauri/tauri.conf.json` use that mode. The original `concatenateModules: false` finding was removed in the second tranche; verify the current `next.config.mjs` before relying on historical line references. `experimental.forceSwcTransforms: true` (`next.config.mjs:47-49`) combined with `.babelrc` still deserves a build-mode check.

### F7 — Background loops and global mutations — **medium**
- MCP market polls every 1 s unconditionally (`src/app/components/features/mcp-market.tsx:77-91`) and calls `checkServerStatus` from inside a sort comparator (`:419-421` agent-reported), i.e. O(n log n) status calls per render.
- Realtime voice pushes audio data into React state at animation-frame rate (`src/features/realtime/components/realtime-chat.tsx:287-309`); `VoicePrint` reinitializes its canvas when `frequencies` changes.
- `useHotKey` rebinds its window listener on every render (`src/app/components/layout/sidebar.tsx:46-63`).
- Sidebar drag writes global config every ~20 ms (`sidebar.tsx:89-103`); `createPersistStore.update` deep-clones the entire state with `JSON.parse(JSON.stringify(...))` (`src/app/utils/store.ts:61-68`).
- All 20 locales are statically imported (`src/i18n/locales/index.ts:1-20`), and wide barrels (`src/app/utils/index.ts`, `src/app/store/index.ts`, `src/app/components/index.ts`) undermine tree-shaking.

### F8 — Startup work delays usable UI — **medium**
Hydration gate in `src/app/components/layout/home.tsx:127-135`, font stylesheet injected only after hydration (`home.tsx:137-149,173-175`), model/config/MCP fetches on mount (`home.tsx:223-258`), duplicate MCP checks (`sidebar.tsx:236-244`), third-party scripts on by default (`src/app/layout.tsx:54-68`, `src/constants/paths.ts:92`), and a service worker that forces reloads on install/controller change (`public/serviceWorkerRegister.js:7-24`).

### Existing good patterns to preserve
`next/dynamic` already defers Chat, Settings, masks/plugins, MCP, SD, markdown, and ChatList (`home.tsx:43-83`, `sidebar.tsx:42-44`, `chat.tsx:139-141`); messages are paginated to `3 * CHAT_PAGE_SIZE` (45) rows (`chat.tsx:1403-1409`); `MarkdownContent` is memoized; model filtering, export selection, artifact state, and plugin schema parsing are memoized/debounced; `accessCode` uses a scalar selector (`chat.tsx:145`).

---

## 2. Execution plan

Each phase must pass the Section 4 checklist before the next begins. Preserve behavior; no UI or API changes.

### P0 — Instrument and define budgets (prerequisite)
| Task | Detail |
|---|---|
| P0.1 | Add a production profiling script: React Profiler trace of one streaming response (record render count/duration for `ChatView`, `ChatAction`, `ChatItem`, `Markdown`, sidebar). |
| P0.2 | Add bundle analysis to `pnpm build` (e.g. `@next/bundle-analyzer` or equivalent) and record initial JS, largest chunk, and mermaid/emoji/heic/rt-client presence. Measure `pnpm export` separately. |
| P0.3 | Run Lighthouse (or equivalent) against `pnpm start` on a cold cache: FCP, LCP, TBT, TTI, total JS transferred. |
| P0.4 | Set budgets and a regression gate in CI: initial JS, largest chunk, and a render-count assertion for a streaming message. Record targets after first measurement. |

**Exit criteria:** numbers committed in `docs/architecture/UI_PERFORMANCE_PLAN.md` (baseline table), budget gate active.

### P1 — Streaming and state flow (highest impact)
| Task | File / location | Change |
|---|---|---|
| P1.1 | `src/features/chat/store/chat.ts:468-476,486-501` | Buffer `onUpdate` chunks and flush at ~30-60 ms via a single scheduled update (rAF/setTimeout), plus a final flush in `onFinish`/`onError`. Preserve exact final content. |
| P1.2 | `chat.ts:811-820`, `chat.ts:648-658`, `chat.ts:398-409` | Make session/message updates immutable: return a new `sessions` array and replace only the changed message. Keep stats/`lastUpdate` semantics in `onNewMessage`. |
| P1.3 | `chat.ts:230-234` and streaming callbacks | Separate transient streaming draft (content/tools/streaming flags) from persisted committed sessions; persist only on finish. Use `partialize` in `createPersistStore` so `streaming` and temporary tool state never hit IndexedDB. |
| P1.4 | `src/app/utils/store.ts:37,44-77` | Confirm `partialize`/hydration guard behavior (`src/app/utils/indexedDB-storage.ts:19-23`) with tests so throttled/deferred writes are never silently dropped. |
| P1.5 | Hot components (`chat.tsx`, `chat-list.tsx`, `markdown.tsx`, `sidebar.tsx`, `settings.tsx`) | Replace whole-store `useChatStore()`/`useAppConfig()` with field-level selectors; use `useShallow` for multi-field selections; fix the tuple selector at `chat-list.tsx:106-114`. |
| P1.6 | `chat.ts:384-395` | Make `currentSession()` pure; move index correction to an explicit action so reading state during render cannot call `set`. |
| P1.7 | `src/app/utils/store.ts:61-68`, `sidebar.tsx:89-103` | Keep `update()`'s deep clone for low-frequency settings only; use local drag state in the sidebar and commit once on drag end. |

**Exit criteria:** streaming trace shows a bounded number of renders per second (not per token); IndexedDB write count per response drops by an order of magnitude; no whole-store subscriptions remain in `chat.tsx` hot paths.

### P2 — Render stability in chat and markdown
| Task | File / location | Change |
|---|---|---|
| P2.1 | `chat.tsx:1356-1391` | Remove `userInput` from `renderMessages` dependencies; render the preview bubble as a separate small component so typing does not invalidate the message list. |
| P2.2 | `chat.tsx:1340-1353` | Move the `BOT_HELLO` injection into the `useMemo` result instead of mutating it during render. |
| P2.3 | `chat.tsx:1790-2047` | Extract a `React.memo`'d `MessageRow` with stable props; compute `getMessageImages`/`getMessageTextContent` once per row; memoize `ChatAction` and pass stable callbacks. |
| P2.4 | `chat.tsx:1012-1027,1411-1431` | Replace render-time DOM reads with state updated from scroll/resize events; rAF-throttle `onChatBodyScroll` and coalesce its setters. |
| P2.5 | `chat.tsx:478-482` | Give the auto-scroll effect explicit dependencies; keep the message-count effect separate. |
| P2.6 | `chat.tsx:2055-2077`, `chat.tsx:1451-1497` | Hoist inline callbacks/command objects (or `useCallback`/`useMemo`) so `ChatActions` memoization and `useCommand` stop re-running. |
| P2.7 | `markdown.tsx:270-317,321-352` | Hoist plugin/component objects to module scope; memoize `Markdown` so unchanged messages never re-render. |
| P2.8 | `markdown.tsx:187-193` | Debounce/avoid the `scrollHeight` read + setState in `CustomCode`; only measure when content is final. |
| P2.9 | `src/features/chat/components/message-selector.tsx:191-234`, `chat-list.tsx:143-167` | Memoize rows, memoize date formatting, and pass stable handlers. |

**Exit criteria:** typing produces no visible message-row re-renders in the Profiler; a streamed token invalidates only the streaming row.

### P3 — Bundle size and loading
| Task | File / location | Change |
|---|---|---|
| P3.1 | `markdown.tsx:10,28-45,83-99` | Move `Mermaid` to its own `next/dynamic` component, imported only when a `language-mermaid` block is detected; initialize mermaid inside that component. |
| P3.2 | `src/app/utils/chat.ts:54-67` | Replace `require("heic2any")` with `await import("heic2any")` inside the HEIC branch. |
| P3.3 | `chat.tsx:125`, `src/features/realtime/components/index.ts:1`, `realtime-chat.tsx:14-20` | Dynamically import `RealtimeChat`; make `Voice` a type-only import in `realtime-config.tsx:7`. |
| P3.4 | `src/components/ui/emoji.tsx:1-5,31-45,95-108` | Split `Avatar`/`EmojiAvatar` from `AvatarPicker`; lazy-load only the picker UI. |
| P3.5 | `exporter.tsx:34`, `chat.tsx:116` | Lazy-load `ExportMessageModal` and/or dynamically import `html-to-image` inside export handlers. |
| P3.6 | `src/i18n/locales/index.ts:1-20,88-94` | Dynamically import the selected locale plus English fallback; keep language metadata static. |
| P3.7 | `src/app/utils/index.ts`, `src/app/store/index.ts`, `src/app/components/index.ts` | Replace barrel imports in core route files with direct leaf imports to avoid side-effectful modules (GA, HEIC, store init). |
| P3.8 | `next.config.mjs:21-25,41-44` | Keep `LimitChunkCountPlugin` only for a proven `file://` Tauri constraint; remove `concatenateModules: false`; align Babel/SWC configuration. Validate `pnpm build` and `pnpm export` separately. |
| P3.9 | `src/app/layout.tsx:2-4`, `markdown.scss`, `highlight.scss`, KaTeX assets | Move markdown/highlight styles into the markdown chunk; trim KaTeX font variants where feasible. |

**Exit criteria:** mermaid, heic2any, rt-client, emoji picker, and html-to-image absent from the initial chunk graph; both build modes pass the P0 budgets.

### P4 — Background loops and startup
| Task | File / location | Change |
|---|---|---|
| P4.1 | `mcp-market.tsx:77-91,419-421,479-534` | Precompute status entries outside the sort comparator, skip identical status updates, and increase the poll interval (or poll only while the page is visible). |
| P4.2 | `realtime-chat.tsx:287-309`, `src/features/voice/components/voice-print.tsx:64-99,173` | Drive the visualizer from a canvas ref; throttle to ~30 Hz and stop React state updates per frame. |
| P4.3 | `sidebar.tsx:46-63` | Add an effect dependency array (or `useEvent`-style ref) so the hotkey listener is bound once. |
| P4.4 | `home.tsx:137-149,173-175` | Move font preconnect/preload into `<head>` (prefer `next/font`) and reduce requested weights. |
| P4.5 | `home.tsx:223-258`, `sidebar.tsx:236-244` | Defer non-critical config/MCP checks to idle time and consolidate duplicate checks. |
| P4.6 | `src/app/layout.tsx:54-68`, `src/constants/paths.ts:92` | Remove the default GA ID; gate analytics behind explicit configuration/consent. |
| P4.7 | `public/serviceWorkerRegister.js:7-24` | Remove forced reload on first install; use a user-controlled update flow. |
| P4.8 | `ui-lib.tsx:463-471`, `exporter.tsx:583,600`, `chat.tsx:1996-2021`, large `public/plugins/**/preview.png` | Use `next/image` with dimensions/`sizes` where supported; convert oversized static previews to WebP/AVIF. |

**Exit criteria:** no per-frame React state updates, no unconditional 1 s full-page re-render, and no forced reload on first visit.

### P5 — Guardrails
- Add a bundle-size check to `.github/workflows/test.yml` so regressions fail CI.
- Add unit tests for the streaming batching/flush logic and for persistence `partialize` behavior.
- Document the profiling steps in `docs/architecture/` alongside the baseline table.
- Keep this plan updated with measured before/after numbers after each phase.

---

## 3. Explicitly out of scope (separate bug fixes)

These were found during analysis but are correctness issues, not UI performance work; fix them in a separate change:
- `src/app/utils/sync.ts:166-179` uses `localState.lastUpdateTime` where `remoteState.lastUpdateTime` appears intended.
- `src/features/chat/store/chat.ts:648-658` (`updateMessage`) skips `lastUpdate`, stats, and summarize checks.
- `src/app/utils/indexedDB-storage.ts:19-23` may drop valid writes when the hydration flag shape differs (verify with P1.4 tests).

---

## 4. Verification checklist (run after every phase)

```bash
pnpm lint
pnpm typecheck
pnpm test:ci
pnpm build
pnpm export
```

Plus P0-specific checks:
- React Profiler render counts for a 500-token streamed response (before/after).
- IndexedDB write count during the same response.
- Lighthouse FCP/LCP/TBT/TTI and initial JS transfer (production `pnpm start`).
- Bundle analyzer diff for `pnpm build` and `pnpm export`.

Baseline table to be filled in P0:

Measured with `pnpm bundle:report` after a standalone `pnpm build` (raw bytes), plus the route table printed by `next build`. Export mode collapses to one chunk by design (see F6) and is excluded from the budget gate.

| Metric | Baseline (P0) | After P1 | After P2 | After P3 | After P4 |
|---|---|---|---|---|---|
| Streamed response renders | — (pending P0.1 Profiler trace) | — | — | — | — |
| IndexedDB writes / response | — (pending P0.1 trace) | — | — | — | — |
| Initial JS (build / export) | 921 kB First Load (first tranche, pre-lazy-loading) | 921 kB / 2.19 MB | 496 kB / 2.18 MB | 493 kB / 2.18 MB | 493 kB / 2.18 MB |
| Largest chunk (initial, raw) | not recorded pre-tranche | — | — | 565,030 B (`app/page-*.js`); initial total 1,691,352 B raw (11 files) | unchanged; budget 620,000 B |
| LCP / TBT / TTI | — (pending P0.3 cold-cache production Lighthouse; dev-only smoke sample in tranche 4 is not a baseline) | — | — | — | — |
