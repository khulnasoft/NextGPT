# NextGPT — Project Analysis & Improvement Roadmap

**Scope:** Read-only review of the checked-out `main` snapshot, with a new prioritized roadmap. No application code was changed.

## Executive summary

NextGPT is a mature multi-provider AI client spanning Next.js, browser/PWA, and Tauri desktop, with substantial existing work in architecture documentation and chat-render performance. The best next step is not a wholesale rewrite: establish a trustworthy current baseline, resolve the highest-risk security and reliability questions, then improve boundaries and delivery guardrails in small, reversible increments.

The checkout already has feature-oriented modules such as `src/features/chat`, `src/features/settings`, `src/features/plugins`, `src/i18n`, and `src/lib`. Some existing architecture documents still describe earlier locations under `src/app/`, and the performance plan records completed implementation tranches alongside older initial findings. Treat historical measurements and file references as leads, not as current-state facts, until re-verified.

## Implementation kickoff — Phase 0 baseline

**Run date:** 2026-12-10

**Baseline commit:** `4d07ac57a08709ad87e1b9466d141b317672e2f6`

**Working branch:** `v0/roadmap-phase-0`

Checks run against this checkout:

| Check            | Result                   | Notes                                                                                          |
| ---------------- | ------------------------ | ---------------------------------------------------------------------------------------------- |
| `pnpm typecheck` | Pass                     | `tsc --noEmit`, no diagnostics                                                                 |
| `pnpm lint`      | Pass with warnings       | Existing hook-dependency and `<img>` warnings; no lint errors                                  |
| `pnpm test:ci`   | Pass                     | 44 suites, 201 tests                                                                           |
| `pnpm build`     | Pass with build warnings | Next.js 14.2.35 standalone build completed; webpack reported SCSS cache-serialization warnings |
| `pnpm export`    | Pass with build warnings | Static export completed; same SCSS cache-serialization warning class                           |

The prior baseline figures in `REFACTORING_PLAN.md` and `UI_PERFORMANCE_PLAN.md` are historical and must not be treated as this checkout's current measurements. Current source includes extracted `src/features/chat`, `src/features/realtime`, `src/features/voice`, `src/components/ui`, and `src/i18n` modules; several architecture documents still describe the earlier `src/app/` locations. The 2026-12-10 run did not collect production Lighthouse/Web Vitals, bundle-size metrics, React Profiler counts, or IndexedDB write counts, so those remain unmeasured. This records an initial engineering baseline, not completion of Phase 0.

The build configuration at `next.config.mjs` still sets `eslint.ignoreDuringBuilds` and `typescript.ignoreBuildErrors` to `true`. CI workflow `.github/workflows/test.yml` runs Jest only, so passing build output is not a substitute for the explicit typecheck and lint commands above.

## Current-state assessment

### Strengths

- Broad provider support is organized behind a shared client contract, with server-side proxy handlers and provider-specific adapters.
- The product has explicit privacy intent: chats are stored locally, not in a central account database.
- The codebase has automated Jest coverage and documented lint, typecheck, build, export, and Tauri checks.
- Existing performance work reports significant improvements to web First Load JS and targeted tests for store updates, streaming, and render stability.
- The repository already documents architecture inventory, boundaries, provider behavior, and phased refactoring; this is a good foundation for incremental maintenance.

### Risks and opportunities

1. **Security and privacy review should precede structural migrations.** The access store is now at `src/features/authentication/store/access.ts`; the prior boundary audit describes persisted provider credentials there, but that data flow has not yet been re-traced on the current tree. Review key persistence, export/sync behavior, reset behavior, and provider request paths; avoid changing storage semantics until compatibility and threat model are understood.
2. **Proxy and plugin trust boundaries need explicit tests.** Provider adapters are now under `src/providers/adapters/`, including the generic proxy; OpenAPI plugin state is under `src/features/plugins/`, and MCP remains under `src/features/mcp/`. Review destination validation, redirects, private-network access, forwarded headers, response limits, and authorization per operation. These are review topics, not confirmed vulnerabilities.
3. **Historical architecture documents are out of sync.** The active tree has extracted feature modules and `src/i18n`/`src/lib`, while older documents describe corresponding code under `src/app`. The roadmap, inventory, dependency graph, and boundary tables should use one current snapshot and label completed vs. planned work.
4. **Quality gates may not reflect actual health.** Prior documentation reports `next.config.mjs` ignores TypeScript/ESLint build failures and a historical non-zero typecheck baseline; verify current config and CI before relying on build success. Tests alone do not cover all route authorization, streaming failure, browser persistence, or Tauri paths.
5. **The platform matrix increases regression surface.** Web, static export, PWA/service worker, and Tauri have different bundling and runtime constraints. Maintain separate verification for each supported target and avoid assuming a web build validates desktop behavior.
6. **Dependency/toolchain age merits a staged review.** The checked-in manifest shows Next.js 14, React 18, TypeScript 5.2, and ESLint 8. Upgrade only after inventorying compatibility constraints and establishing tests; avoid combining framework upgrades with broad module moves.

## Prioritized plan

### Phase 0 — Establish the real baseline (first)

**Goal:** Make the improvement work measurable and prevent stale findings from driving changes.

- Re-run `pnpm typecheck`, `pnpm lint`, `pnpm test:ci`, `pnpm build`, and `pnpm export`; record exact outcomes and known environmental blockers.
- Inspect current CI workflows and `next.config.mjs` to verify which failures are enforced vs. ignored.
- Re-measure production web bundle size and cold-load web vitals; separately record static-export output. The figures in `UI_PERFORMANCE_PLAN.md` are historical until reproduced on this checkout.
- Refresh architecture inventory, boundary violations, dependency graph, provider inventory, and refactoring plan against the active paths. Mark each item **current**, **completed**, **superseded**, or **needs validation**.
- Add a lightweight baseline table with date, commit, command, result, and metric source.

**Exit criteria:** Current-state docs agree on module locations; CI/build/test baseline is reproducible; old findings are clearly labeled.

### Phase 1 — Security and data-handling assurance (highest risk)

**Goal:** Validate sensitive-data handling and external-request boundaries without changing product behavior unexpectedly.

**Initial review (2026-12-10):** Removed server-side logs that exposed configured provider API keys, raw access codes, hashed access-code sets, and request IP addresses. Added `tests/api/no-secret-logging.test.ts` to prevent credential/address logging regressions. The access store at `src/features/authentication/store/access.ts` is persisted through `createPersistStore` (IndexedDB with a localStorage fallback) and its provider keys are used by browser API adapters; this is local browser storage, not a server-side secret vault. Cloud sync now omits provider keys, provider secrets, legacy `token`, and `accessCode` from outgoing snapshots, and ignores those fields from older remote snapshots while preserving the local values. Existing remote data is not scrubbed out of band; each active namespace is replaced with the filtered snapshot on its next successful sync. Manual JSON export/import behavior remains unchanged and still includes access-store secrets; reset semantics remain to trace.

**Endpoint policy update:** Blob/KV routes now fail closed unless the server has `VERCEL_STORAGE_ACCESS_KEY` configured and the request supplies the exact value. The generic plugin proxy now fails closed without `PLUGIN_PROXY_ALLOWED_HOSTS`, accepts only exact allowlisted HTTPS hostnames on the default port, and rejects redirects. Plugin authorization headers are still forwarded only to those explicitly trusted hosts; allowlisted hosts are an administrative trust decision, and this application-level check does not resolve DNS or independently verify destination IP ranges. The new environment settings are documented in `.env.template` and the Vercel storage deployment guide.

- Trace provider-key lifecycle from entry/configuration through persisted stores, IndexedDB/localStorage, exports, sync, logs, and outbound requests. Document the data flow and deletion/reset behavior.
- Review server-only config serialization and public config endpoints; confirm secrets are never returned to client-visible config or error output.
- Audit shared access-code checks and apply consistent authorization at each protected API/action, including MCP and storage routes. Test both denied and authorized cases.
- Review generic proxy/plugin destination validation, redirects, DNS/IP resolution, headers, payload/response size limits, timeouts, and error mapping. Define policy first; add tests for policy boundaries.
- Review HTML rendering/sanitization paths and external content handling, including plugin definitions, artifacts, and markdown.
- Add security tests around authorization, malformed requests, credential non-disclosure, and disallowed destinations. Keep findings factual and severity-ranked.

**Exit criteria:** Threat model and key data-flow notes exist; sensitive routes have authorization tests; proxy policy is explicit and covered by regression tests.

### Phase 2 — Reliability and test coverage

**Goal:** Turn existing behavior into stable, automated contracts.

- Add tests for streaming completion/error/abort paths, ensuring buffered content flushes exactly once and persisted state is consistent.
- Test persistence hydration, storage failures/quota behavior, migrations, and sync conflict/error paths.
- Expand provider contract tests for request headers, payload shape, non-2xx responses, cancellation, and malformed upstream streams.
- Add route-level tests for config visibility and access checks; add browser smoke coverage for chat, settings, and data reset.
- Make Tauri checks visible in CI where system dependencies permit; otherwise document a reproducible supported runner.
- Add regression checks for static export and PWA/service-worker update behavior.

**Exit criteria:** Critical user workflows and protected boundaries have automated tests; failures identify the affected platform.

### Phase 3 — Architecture and maintainability

**Goal:** Continue extraction only where it reduces coupling and operational risk.

- Refresh dependency graph and identify the remaining live barrels/cycles from actual imports.
- Break remaining store↔utility cycles and narrow imports in hot/core modules before moving more files.
- Re-audit direct `window.__TAURI__` usage and consolidate remaining call sites behind `src/lib/platform/desktop/` if the current import graph still has bypasses; the old audit's file references predate the store extractions.
- Separate client-safe and server-only provider/proxy code with explicit server-only boundaries; keep route files thin without changing endpoints.
- Reduce oversized barrel exports where they pull unrelated platform/provider code into client graphs.
- Move locale/mask modules only after eliminating app-store dependencies; avoid mechanical moves that merely relocate coupling.

**Exit criteria:** Dependency direction is documented and enforced; server-only modules are not reachable from client bundles; migrations pass all platform checks.

### Phase 4 — Performance and bundle budgets

**Goal:** Preserve prior gains and optimize based on production evidence.

- Reproduce the reported web bundle reduction and identify current initial chunk contents; measure export separately since single-chunk constraints may remain for Tauri.
- Profile a representative long streamed response and verify render counts, IndexedDB writes, and responsiveness under realistic message history.
- Audit optional/heavy features (diagram rendering, emoji picker, image conversion, realtime audio, export) for lazy-loading in the _current_ dependency graph.
- Add budgets only after a clean baseline and ensure CI checks the same build target users deploy.
- Check loading and layout stability on mobile and desktop; avoid optimizing development-only chunk sizes as production evidence.

**Exit criteria:** Production bundle/vitals and streaming metrics are recorded; regression thresholds are stable and enforced.

### Phase 5 — Supported-toolchain modernization

**Goal:** Reduce maintenance and security exposure with controlled upgrades.

- Create a dependency inventory grouped by runtime, build tooling, native modules, and provider SDKs; identify unused/outdated packages.
- Upgrade Next.js/React/TypeScript/ESLint in isolated increments, following official migration guidance and checking Tauri/static-export compatibility.
- Refresh lockfile and CI runtime versions together; remove deprecated scripts/config only after all callers are migrated.
- Add dependency update and vulnerability review cadence; prioritize reachable production dependencies over indiscriminate version bumps.

**Exit criteria:** Supported runtime/toolchain is explicit, CI runs it, and all deploy targets pass after each upgrade slice.

## Suggested sequencing and ownership

| Order | Workstream                                    | Priority | Why now                                                             |
| ----- | --------------------------------------------- | -------: | ------------------------------------------------------------------- |
| 1     | Baseline and doc reconciliation               |       P0 | Avoid optimizing or fixing stale file paths and metrics             |
| 2     | Sensitive data + proxy authorization review   |       P0 | Highest potential impact; informs safe refactor boundaries          |
| 3     | Reliability test coverage                     |       P1 | Protect streaming, persistence, and multi-platform behavior         |
| 4     | Remaining boundary/cycle work                 |       P1 | Makes later feature work safer and reduces accidental coupling      |
| 5     | Performance budgets and targeted optimization |       P2 | Preserve already-reported gains with measurable guardrails          |
| 6     | Framework/dependency modernization            |       P2 | Valuable, but best after the baseline and regression coverage exist |

## Validation checklist

Run the applicable checks after each phase or migration slice:

```text
pnpm typecheck
pnpm lint
pnpm test:ci
pnpm build
pnpm export
```

For user-visible changes, add a browser smoke test. For API/security changes, add both an unauthorized-case and intended-authorized-case test. For Tauri-only code, use the supported desktop build/check environment or record the precise missing system dependency rather than claiming validation.

## Caveats

- This is a prioritized engineering roadmap, not a claim that a vulnerability has been confirmed.
- Existing architecture/performance documents contain useful prior work but have mixed historical and current references. Refresh them before using their line numbers, baseline counts, or completion status as authoritative.
- No code, tests, build, or security scan were run as part of creating this document; this turn was a documentation-based repository analysis.
