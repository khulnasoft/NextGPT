// Bundle baseline + budget gate for the `/` route (P0.2/P0.4/P5).
//
// Run after `pnpm build` (standalone/web mode; the export/Tauri build
// collapses everything into one chunk by design and is reported separately
// in docs/architecture/UI_PERFORMANCE_PLAN.md):
//
//   pnpm build && pnpm bundle:report   # print measured sizes
//   pnpm build && pnpm bundle:check    # fail if budgets/markers regress
//
// Sizes are raw (uncompressed) bytes of the JavaScript files Next.js lists
// for `/` in .next/build-manifest.json + .next/app-build-manifest.json.
// The route table printed by `next build` reports gzip-comparable numbers
// (493 kB First Load JS at the time of writing); keep both in the plan doc.
import { readFileSync, statSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const checkMode = args.includes("--check");
const jsonMode = args.includes("--json");
const dirArg = args.indexOf("--dir");
const budgetsArg = args.indexOf("--budgets");
const nextDir = resolve(
  dirArg >= 0 ? args[dirArg + 1] : join(here, "..", ".next"),
);
const budgetsPath = resolve(
  budgetsArg >= 0 ? args[budgetsArg + 1] : join(here, "bundle-budgets.json"),
);

// Code from these packages must stay out of the initial `/` chunks; each is
// loaded on demand (mermaid diagrams, HEIC uploads, the emoji picker,
// realtime voice, message export). Matched case-insensitively against the
// initial chunk contents. Note "heic" alone legitimately appears in the
// upload mime-type check, so match the library name instead.
// For rt-client (realtime voice), use a protocol string literal emitted by
// the package's bundle rather than the package name, which may not survive
// minification/chunking.
const FORBIDDEN_MARKERS = [
  { name: "mermaid", pattern: "mermaid" },
  { name: "heic2any", pattern: "heic2any" },
  { name: "emoji-picker", pattern: "emoji-picker" },
  { name: "rt-client", pattern: "input_audio_buffer.speech_started" },
  { name: "html-to-image", pattern: "html-to-image" },
];

function fail(message) {
  console.error(`bundle-baseline: ${message}`);
  process.exit(2);
}

const buildManifestPath = join(nextDir, "build-manifest.json");
const appBuildManifestPath = join(nextDir, "app-build-manifest.json");
if (!existsSync(buildManifestPath) || !existsSync(appBuildManifestPath)) {
  fail(
    `no build output found in ${nextDir}. Run \`pnpm build\` first (standalone/web mode).`,
  );
}

const buildManifest = JSON.parse(readFileSync(buildManifestPath, "utf8"));
const appBuildManifest = JSON.parse(
  readFileSync(appBuildManifestPath, "utf8"),
);

// App Router `/` loads rootMainFiles plus the /layout and /page entries.
// (build-manifest pages["/_app"] is the pages-router fallback and is not
// loaded for this route, so it is deliberately excluded.)
const initialFiles = [
  ...new Set([
    ...(buildManifest.rootMainFiles ?? []),
    ...(appBuildManifest.pages?.["/layout"] ?? []),
    ...(appBuildManifest.pages?.["/page"] ?? []),
  ]),
].filter((file) => file.endsWith(".js"));

if (initialFiles.length === 0) {
  fail("no initial JavaScript files listed for `/` in the build manifests.");
}

const chunks = initialFiles
  .map((file) => ({ file, bytes: statSync(join(nextDir, file)).size }))
  .sort((a, b) => b.bytes - a.bytes);
const initialJsBytes = chunks.reduce((sum, chunk) => sum + chunk.bytes, 0);
const largestChunk = chunks[0];

const markerHits = [];
for (const { file } of chunks) {
  const content = readFileSync(join(nextDir, file), "utf8");
  const lower = content.toLowerCase();
  for (const marker of FORBIDDEN_MARKERS) {
    const pattern =
      typeof marker === "string" ? marker : marker.pattern;
    const name = typeof marker === "string" ? marker : marker.name;
    // Package-name markers are matched case-insensitively; protocol/string
    // literals from bundled code are matched as-is to avoid false positives.
    const haystack =
      typeof marker === "string" || /^[a-z0-9-]+$/.test(pattern)
        ? lower
        : content;
    if (haystack.includes(pattern)) {
      markerHits.push({ marker: name, file });
    }
  }
}

let budgets = null;
if (checkMode) {
  if (!existsSync(budgetsPath)) {
    fail(`budgets file not found: ${budgetsPath}`);
  }
  budgets = JSON.parse(readFileSync(budgetsPath, "utf8"));
}

const violations = [];
if (budgets) {
  if (initialJsBytes > budgets.maxInitialJsBytes) {
    violations.push(
      `initial JS ${initialJsBytes} bytes exceeds budget ${budgets.maxInitialJsBytes} bytes`,
    );
  }
  if (largestChunk.bytes > budgets.maxLargestChunkBytes) {
    violations.push(
      `largest chunk ${largestChunk.file} (${largestChunk.bytes} bytes) exceeds budget ${budgets.maxLargestChunkBytes} bytes`,
    );
  }
}
for (const hit of markerHits) {
  violations.push(
    `forbidden marker "${hit.marker}" found in initial chunk ${hit.file}`,
  );
}

const report = {
  route: "/",
  initialJsBytes,
  largestChunk,
  chunkCount: chunks.length,
  forbiddenMarkerHits: markerHits,
  budgets,
  violations,
  topChunks: chunks.slice(0, 10),
};

if (jsonMode) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`route:            /`);
  console.log(`initial JS:       ${initialJsBytes} bytes (${chunks.length} files, raw)`);
  console.log(`largest chunk:    ${largestChunk.bytes} bytes (${largestChunk.file})`);
  console.log(`forbidden markers in initial chunks: ${markerHits.length}`);
  console.log(`top chunks:`);
  for (const chunk of chunks.slice(0, 10)) {
    console.log(`  ${String(chunk.bytes).padStart(8)}  ${chunk.file}`);
  }
  if (budgets) {
    console.log(
      `budgets:          initial <= ${budgets.maxInitialJsBytes}, largest <= ${budgets.maxLargestChunkBytes}`,
    );
  }
}

if (checkMode && violations.length > 0) {
  console.error("\nbundle-baseline: BUDGET CHECK FAILED:");
  for (const violation of violations) {
    console.error(`  - ${violation}`);
  }
  process.exit(1);
}
if (checkMode) {
  console.log("\nbundle-baseline: budget check passed.");
}
