import { jest } from "@jest/globals";
import React, { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import {
  getCSSVar,
  isIOS,
  useMobileScreen,
  useWindowSize,
} from "../../src/app/utils/dom";

function ViewportProbe() {
  const { width, height } = useWindowSize();
  const isMobile = useMobileScreen();

  return <div>{`${width}x${height}:${isMobile}`}</div>;
}

describe("hydration safety", () => {
  test("viewport hooks render deterministic markup before measurement", () => {
    const html = renderToString(<ViewportProbe />);

    expect(html).toContain("0x0:false");
    expect(html).not.toContain(`${window.innerWidth}x${window.innerHeight}`);
  });

  test("viewport markup hydrates without a mismatch", async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement("div");
    container.innerHTML = renderToString(<ViewportProbe />);
    document.body.appendChild(container);

    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    let root: Root | undefined;

    try {
      await act(async () => {
        root = hydrateRoot(container, <ViewportProbe />);
      });

      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      act(() => root?.unmount());
      consoleError.mockRestore();
      container.remove();
      delete (globalThis as any).IS_REACT_ACT_ENVIRONMENT;
    }
  });

  test("browser-only helpers are safe without browser globals", () => {
    const navigatorDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "navigator",
    );
    const documentDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "document",
    );

    try {
      Object.defineProperty(globalThis, "navigator", {
        value: undefined,
        configurable: true,
      });
      Object.defineProperty(globalThis, "document", {
        value: undefined,
        configurable: true,
      });

      expect(isIOS()).toBe(false);
      expect(getCSSVar("--theme-color")).toBe("");
    } finally {
      if (navigatorDescriptor) {
        Object.defineProperty(globalThis, "navigator", navigatorDescriptor);
      }
      if (documentDescriptor) {
        Object.defineProperty(globalThis, "document", documentDescriptor);
      }
    }
  });
});
