import { jest } from "@jest/globals";

// Regression coverage for the shared MCP-enabled check: Home and the sidebar
// both need the deployment flag on startup, so concurrent callers must share
// a single server-action request, and a failed request must not poison the
// cache for the rest of the page session.
describe("getMcpEnabledOnce", () => {
  async function loadEnabledClient() {
    jest.resetModules();
    const isMcpEnabled = jest.fn<() => Promise<boolean>>();
    jest.unstable_mockModule("@/features/mcp/actions", () => ({
      isMcpEnabled,
    }));
    const enabledClient = await import(
      "../../src/features/mcp/enabled-client"
    );
    return { ...enabledClient, isMcpEnabled };
  }

  test("shares one in-flight check between concurrent callers", async () => {
    const { getMcpEnabledOnce, isMcpEnabled } = await loadEnabledClient();
    isMcpEnabled.mockResolvedValue(true);

    const [first, second] = await Promise.all([
      getMcpEnabledOnce(),
      getMcpEnabledOnce(),
    ]);

    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(isMcpEnabled).toHaveBeenCalledTimes(1);
  });

  test("clears the cache after a failure so the next caller can retry", async () => {
    const { getMcpEnabledOnce, isMcpEnabled } = await loadEnabledClient();
    isMcpEnabled
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValue(false);

    await expect(getMcpEnabledOnce()).rejects.toThrow("network down");
    await expect(getMcpEnabledOnce()).resolves.toBe(false);
    expect(isMcpEnabled).toHaveBeenCalledTimes(2);
  });
});
