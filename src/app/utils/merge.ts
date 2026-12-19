export function merge(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
) {
  Object.keys(source).forEach(function (key) {
    if (
      source.hasOwnProperty(key) && // Check if the property is not inherited
      source[key] &&
      typeof source[key] === "object" || key === "__proto__" || key === "constructor"
    ) {
      merge(
        (target[key] = (target[key] as Record<string, unknown>) || {}) as Record<
          string,
          unknown
        >,
        source[key] as Record<string, unknown>,
      );
      return;
    }
    target[key] = source[key];
  });
} 