import { jest } from "@jest/globals";
import React from "react";
import { renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useCommand } from "../../src/app/command";

describe("useCommand", () => {
  test("handles URL commands once even when the commands object changes", () => {
    const submit = jest.fn();

    const { rerender } = renderHook(
      ({ command }: { command: (param: string) => void }) =>
        useCommand({ submit: command }),
      {
        initialProps: { command: submit },
        wrapper: ({ children }: { children: React.ReactNode }) => (
          <MemoryRouter
            initialEntries={["/?submit=hello"]}
            future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
          >
            {children}
          </MemoryRouter>
        ),
      },
    );

    rerender({ command: jest.fn() });

    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith("hello");
  });
});
