import {
  DEFAULT_MCP_PRESET_SOURCES,
  normalizePresetServers,
} from "../../src/features/mcp/presets";

describe("MCP market presets", () => {
  const validPreset = {
    id: "filesystem",
    name: "Filesystem",
    description: "File tools",
    tags: ["files", 1],
    repo: "https://example.com/filesystem",
    command: "npx",
    baseArgs: ["-y", "@modelcontextprotocol/server-filesystem", 2],
    configurable: true,
    configSchema: {
      properties: {
        paths: {
          type: "array",
          description: "Allowed paths",
          required: true,
          minItems: 1,
          itemLabel: "Path",
          addButtonText: "Add path",
        },
        invalid: { description: "missing type" },
      },
    },
    argsMapping: {
      paths: { type: "spread", position: 2 },
      token: { type: "env", key: "TOKEN" },
      invalid: { type: "other" },
    },
  };

  test("normalizes valid presets and drops malformed fields", () => {
    expect(normalizePresetServers([validPreset])).toEqual([
      {
        id: "filesystem",
        name: "Filesystem",
        description: "File tools",
        repo: "https://example.com/filesystem",
        tags: ["files"],
        command: "npx",
        baseArgs: ["-y", "@modelcontextprotocol/server-filesystem"],
        configurable: true,
        configSchema: {
          properties: {
            paths: {
              type: "array",
              description: "Allowed paths",
              required: true,
              minItems: 1,
              itemLabel: "Path",
              addButtonText: "Add path",
            },
          },
        },
        argsMapping: {
          paths: { type: "spread", position: 2 },
          token: { type: "env", key: "TOKEN" },
        },
      },
    ]);
  });

  test("accepts wrapped preset lists", () => {
    for (const key of ["data", "servers", "items"]) {
      expect(normalizePresetServers({ [key]: [validPreset] })).toHaveLength(1);
    }
  });

  test("skips entries without a usable id, name, or command", () => {
    expect(
      normalizePresetServers([
        validPreset,
        null,
        "invalid",
        { ...validPreset, id: "" },
        { ...validPreset, name: "" },
        { ...validPreset, command: "" },
      ]),
    ).toHaveLength(1);
  });

  test("provides safe defaults for optional fields", () => {
    const [preset] = normalizePresetServers([
      { id: "minimal", name: "Minimal", command: "node" },
    ]);

    expect(preset).toMatchObject({
      description: "",
      repo: "",
      tags: [],
      baseArgs: [],
      configurable: false,
    });
    expect(preset.configSchema).toBeUndefined();
    expect(preset.argsMapping).toBeUndefined();
  });

  test("falls back to the built-in example preset source", () => {
    expect(DEFAULT_MCP_PRESET_SOURCES).toContain(
      "https://raw.githubusercontent.com/khulnasoft/NextGPT-MCP/main/example.json",
    );
  });
});
