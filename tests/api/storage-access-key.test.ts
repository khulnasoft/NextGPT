import { hasValidStorageAccessKey } from "../../src/app/api/storage/access";

describe("Vercel storage access key", () => {
  test("requires a configured server key and an exact client match", () => {
    expect(hasValidStorageAccessKey(undefined, "client-value")).toBe(false);
    expect(hasValidStorageAccessKey("server-value", null)).toBe(false);
    expect(hasValidStorageAccessKey("server-value", "wrong-value")).toBe(false);
    expect(hasValidStorageAccessKey("server-value", "server-value")).toBe(true);
  });
});
