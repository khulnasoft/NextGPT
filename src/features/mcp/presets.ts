import type { ArgsMapping, PresetServer } from "./types";

export const DEFAULT_MCP_PRESET_SOURCES = [
  "https://nextgpt.khulnasoft.com/mcp/list",
  "https://raw.githubusercontent.com/khulnasoft/NextGPT-MCP/main/servers.json",
  "https://raw.githubusercontent.com/khulnasoft/NextGPT-MCP/main/index.json",
  "https://raw.githubusercontent.com/khulnasoft/NextGPT-MCP/main/example.json",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function normalizeConfigSchema(
  value: unknown,
): PresetServer["configSchema"] | undefined {
  if (!isRecord(value) || !isRecord(value.properties)) return undefined;

  const properties: NonNullable<PresetServer["configSchema"]>["properties"] =
    {};

  for (const [key, rawProperty] of Object.entries(value.properties)) {
    if (!isRecord(rawProperty) || typeof rawProperty.type !== "string") {
      continue;
    }

    properties[key] = {
      type: rawProperty.type,
      ...(typeof rawProperty.description === "string"
        ? { description: rawProperty.description }
        : {}),
      ...(typeof rawProperty.required === "boolean"
        ? { required: rawProperty.required }
        : {}),
      ...(typeof rawProperty.minItems === "number"
        ? { minItems: rawProperty.minItems }
        : {}),
      // Preserve optional presentation fields used by the market UI.
      ...(typeof rawProperty.itemLabel === "string"
        ? { itemLabel: rawProperty.itemLabel }
        : {}),
      ...(typeof rawProperty.addButtonText === "string"
        ? { addButtonText: rawProperty.addButtonText }
        : {}),
    } as NonNullable<PresetServer["configSchema"]>["properties"][string];
  }

  return Object.keys(properties).length > 0 ? { properties } : undefined;
}

function normalizeArgsMapping(
  value: unknown,
): Record<string, ArgsMapping> | undefined {
  if (!isRecord(value)) return undefined;

  const mappings: Record<string, ArgsMapping> = {};

  for (const [key, rawMapping] of Object.entries(value)) {
    if (!isRecord(rawMapping)) continue;

    const type = rawMapping.type;
    if (type !== "spread" && type !== "single" && type !== "env") continue;

    mappings[key] = {
      type,
      ...(typeof rawMapping.position === "number"
        ? { position: rawMapping.position }
        : {}),
      ...(typeof rawMapping.key === "string" ? { key: rawMapping.key } : {}),
    };
  }

  return Object.keys(mappings).length > 0 ? mappings : undefined;
}

function normalizePresetServer(value: unknown): PresetServer | null {
  if (!isRecord(value)) return null;

  const id = typeof value.id === "string" ? value.id.trim() : "";
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const command = typeof value.command === "string" ? value.command.trim() : "";

  if (!id || !name || !command) return null;

  const configSchema = normalizeConfigSchema(value.configSchema);
  const argsMapping = normalizeArgsMapping(value.argsMapping);

  return {
    id,
    name,
    command,
    description: typeof value.description === "string" ? value.description : "",
    repo: typeof value.repo === "string" ? value.repo : "",
    tags: toStringArray(value.tags),
    baseArgs: toStringArray(value.baseArgs),
    configurable: value.configurable === true,
    ...(configSchema ? { configSchema } : {}),
    ...(argsMapping ? { argsMapping } : {}),
  };
}

export function normalizePresetServers(data: unknown): PresetServer[] {
  let list: unknown = data;

  if (!Array.isArray(data) && isRecord(data)) {
    list = data.data ?? data.servers ?? data.items;
  }

  if (!Array.isArray(list)) return [];

  return list
    .map(normalizePresetServer)
    .filter((preset): preset is PresetServer => preset !== null);
}
