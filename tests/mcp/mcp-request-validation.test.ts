import { jest } from "@jest/globals";
import { executeMcpAction } from "../../src/features/mcp/actions";

describe("executeMcpAction request validation", () => {
  const ORIGINAL_ENABLE_MCP = process.env.ENABLE_MCP;
  const ORIGINAL_CODE = process.env.CODE;

  beforeEach(() => {
    process.env.ENABLE_MCP = "true";
    process.env.CODE = "test-code";
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (ORIGINAL_ENABLE_MCP === undefined) {
      delete process.env.ENABLE_MCP;
    } else {
      process.env.ENABLE_MCP = ORIGINAL_ENABLE_MCP;
    }

    if (ORIGINAL_CODE === undefined) {
      delete process.env.CODE;
    } else {
      process.env.CODE = ORIGINAL_CODE;
    }
  });

  test.each([
    ["unsupported method", { method: "resources/read" }],
    ["missing method", { params: {} }],
    ["invalid params", { method: "tools/call", params: "not-an-object" }],
    ["null request", null],
  ])("rejects an %s", async (_name, request) => {
    await expect(
      executeMcpAction("filesystem", request as any, "test-code"),
    ).rejects.toThrow("Invalid MCP request");
  });

  test("allows a valid tools/call request through to client lookup", async () => {
    await expect(
      executeMcpAction(
        "missing-client",
        {
          method: "tools/call",
          params: { name: "list_files", arguments: {} },
        },
        "test-code",
      ),
    ).rejects.toThrow("Client missing-client not found");
  });
});
