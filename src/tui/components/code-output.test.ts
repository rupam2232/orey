import { describe, expect, it } from "bun:test";
import { filetypeFor } from "./code-output";

describe("diff filetype support", () => {
  it("recognizes the bundled parser languages and aliases", () => {
    expect(filetypeFor("src/app.js")).toBe("javascript");
    expect(filetypeFor("src/app.tsx")).toBe("typescriptreact");
    expect(filetypeFor("README.markdown")).toBe("markdown");
    expect(filetypeFor("src/main.zig")).toBe("zig");
  });

  it("does not select filetypes without a bundled parser", () => {
    expect(filetypeFor("src/app.py")).toBeUndefined();
  });
});
