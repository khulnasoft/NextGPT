import {
  parsePluginProxyAllowedHosts,
  resolveProxyTarget,
} from "../../src/providers/adapters/proxy-policy";

describe("plugin proxy destination policy", () => {
  test("parses exact host entries without wildcards", () => {
    expect(
      parsePluginProxyAllowedHosts(" api.example.com,EXAMPLE.org. "),
    ).toEqual(["api.example.com", "example.org"]);
    expect(parsePluginProxyAllowedHosts(undefined)).toEqual([]);
  });

  test("allows an exact HTTPS host and preserves its API path", () => {
    const target = resolveProxyTarget("https://api.example.com/v1/", [
      "api.example.com",
    ]);

    expect(target?.hostname).toBe("api.example.com");
    expect(target?.pathname).toBe("/v1/");
  });

  test.each([
    ["https://not-allowed.example/v1", ["api.example.com"]],
    ["https://api.example.com.attacker.test/v1", ["api.example.com"]],
    ["http://api.example.com/v1", ["api.example.com"]],
    ["https://user:pass@api.example.com/v1", ["api.example.com"]],
    ["https://api.example.com:8443/v1", ["api.example.com"]],
    ["https://api.example.com/v1?token=unexpected", ["api.example.com"]],
    ["https://api.example.com/v1#fragment", ["api.example.com"]],
  ])("rejects unsafe or non-allowlisted target %s", (baseUrl, hosts) => {
    expect(resolveProxyTarget(baseUrl, hosts)).toBeNull();
  });

  test("fails closed when the deployment has no allowlist", () => {
    expect(resolveProxyTarget("https://api.example.com", [])).toBeNull();
  });
});
