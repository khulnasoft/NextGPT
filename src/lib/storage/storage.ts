export function safeLocalStorage(): {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
} {
  let storage: Storage | null = null;

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      storage = window.localStorage;
    }
  } catch {
    // Browser blocked storage access (e.g. privacy mode); fall back to no-op.
    storage = null;
  }

  // During SSR/prerender there is no browser storage; silently no-op.
  const isServer = typeof window === "undefined";

  return {
    getItem(key: string): string | null {
      if (storage) {
        return storage.getItem(key);
      }
      if (!isServer) {
        console.warn(
          `Attempted to get item "${key}" from localStorage, but localStorage is not available.`,
        );
      }
      return null;
    },
    setItem(key: string, value: string): void {
      if (storage) {
        storage.setItem(key, value);
      } else if (!isServer) {
        console.warn(
          `Attempted to set item "${key}" in localStorage, but localStorage is not available.`,
        );
      }
    },
    removeItem(key: string): void {
      if (storage) {
        storage.removeItem(key);
      } else if (!isServer) {
        console.warn(
          `Attempted to remove item "${key}" from localStorage, but localStorage is not available.`,
        );
      }
    },
    clear(): void {
      if (storage) {
        storage.clear();
      } else if (!isServer) {
        console.warn(
          "Attempted to clear localStorage, but localStorage is not available.",
        );
      }
    },
  };
}
