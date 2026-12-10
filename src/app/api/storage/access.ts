export function hasValidStorageAccessKey(
  expected: string | undefined,
  provided: string | null,
) {
  return Boolean(expected && provided && provided === expected);
}
