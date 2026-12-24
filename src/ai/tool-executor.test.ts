import { describe, expect, it } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ActionTracker } from "./action-tracker";
import { ToolExecutor } from "./tool-executor";
import { defaultAgentConfig } from "./types";

function createExecutor(workspace: string): ToolExecutor {
  const config = {
    ...defaultAgentConfig(),
    codebasePath: workspace,
  };
  return new ToolExecutor(new ActionTracker(), config);
}

describe("ToolExecutor file inspection", () => {
  it("reads full content by default and supports inclusive clamped line ranges", () => {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "orey-read-file-"));
    const contents = "one\r\ntwo\r\nthree\r\n";
    fs.writeFileSync(path.join(workspace, "sample.txt"), contents);
    const executor = createExecutor(workspace);

    try {
      expect(executor.readFile("sample.txt")).toBe(contents);
      expect(executor.readFile("sample.txt", 2)).toBe("two\r\nthree\r\n");
      expect(executor.readFile("sample.txt", undefined, 2)).toBe(
        "one\r\ntwo",
      );
      expect(executor.readFile("sample.txt", 2, 20)).toBe(
        "two\r\nthree\r\n",
      );
      expect(executor.readFile("sample.txt", 2, 2)).toBe("two");
      expect(executor.readFile("sample.txt", 20, 30)).toBe("");
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("reports file metadata and recursive directory totals", () => {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "orey-path-info-"));
    fs.mkdirSync(path.join(workspace, "src", "nested"), { recursive: true });
    fs.mkdirSync(path.join(workspace, "node_modules"), { recursive: true });
    fs.writeFileSync(path.join(workspace, "src", "sample.ts"), "one\ntwo\n");
    fs.writeFileSync(
      path.join(workspace, "src", "nested", "data.json"),
      "{}",
    );
    fs.writeFileSync(path.join(workspace, "node_modules", "ignored.js"), "ignored");
    const executor = createExecutor(workspace);

    try {
      const fileInfo = executor.getPathInfo("src/sample.ts");
      expect(fileInfo).toContain("Type: file");
      expect(fileInfo).toContain("Name: sample.ts");
      expect(fileInfo).toContain("Extension: .ts");
      expect(fileInfo).toContain("Size: 8 bytes");
      expect(fileInfo).toContain("Lines: 2");

      const directoryInfo = executor.getPathInfo("src");
      expect(directoryInfo).toContain("Files (recursive): 2");
      expect(directoryInfo).toContain("Directories (recursive): 1");
      expect(directoryInfo).toContain("Total size: 10 bytes");
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("detects text by file content across extensions and skips binary files", () => {
    const workspace = fs.mkdtempSync(
      path.join(os.tmpdir(), "orey-text-detect-"),
    );
    const markerPath = path.join(workspace, "executed-marker");
    fs.writeFileSync(
      path.join(workspace, "script.py"),
      'import pathlib\npathlib.Path(__file__).with_name("executed-marker").write_text("ran")\nprint("needle")\n',
    );
    fs.writeFileSync(
      path.join(workspace, "extensionless-binary"),
      Buffer.from([0, 1, 2, 255]),
    );
    fs.writeFileSync(
      path.join(workspace, "invalid-utf8.bin"),
      Buffer.from([255, 254]),
    );
    const executor = createExecutor(workspace);

    try {
      expect(executor.searchFiles(".", "*", "needle")).toBe("script.py");
      expect(executor.getPathInfo("script.py")).toContain("Lines: 3");
      expect(executor.getPathInfo("extensionless-binary")).not.toContain(
        "Lines:",
      );
      expect(executor.getPathInfo("invalid-utf8.bin")).not.toContain(
        "Lines:",
      );
      expect(fs.existsSync(markerPath)).toBe(false);
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true });
    }
  });

  it("blocks default and root .gitignore paths from direct file tools", () => {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "orey-ignore-"));
    fs.mkdirSync(path.join(workspace, "private-data"), { recursive: true });
    fs.mkdirSync(path.join(workspace, "coverage"), { recursive: true });
    fs.mkdirSync(path.join(workspace, "node_modules"), { recursive: true });
    fs.writeFileSync(
      path.join(workspace, ".gitignore"),
      "private-data/\ncoverage/\n*.secret\n",
    );
    fs.writeFileSync(path.join(workspace, ".env.local"), "secret");
    fs.writeFileSync(path.join(workspace, "private-data", "secret.txt"), "needle");
    fs.writeFileSync(path.join(workspace, "coverage", "report.txt"), "needle");
    fs.writeFileSync(path.join(workspace, "node_modules", "package.js"), "needle");
    fs.writeFileSync(path.join(workspace, "credentials.secret"), "needle");
    fs.writeFileSync(path.join(workspace, "src.txt"), "visible");
    const executor = createExecutor(workspace);

    try {
      expect(() => executor.readFile(".env.local")).toThrow("excluded by policy");
      expect(() => executor.readFile("private-data/secret.txt")).toThrow(
        "excluded by policy",
      );
      expect(() =>
        executor.modifyFile("private-data/secret.txt", "changed"),
      ).toThrow("excluded by policy");
      expect(() => executor.deleteFile("private-data/secret.txt")).toThrow(
        "excluded by policy",
      );
      expect(() => executor.getPathInfo("coverage")).toThrow(
        "excluded by policy",
      );
      expect(() => executor.analyzeCodebase("node_modules")).toThrow(
        "excluded by policy",
      );
      expect(executor.listFiles(".", true)).not.toContain("private-data");
      expect(executor.searchFiles(".", "*", "needle")).not.toContain(
        "credentials.secret",
      );
      expect(executor.searchFiles(".", "*", "needle")).toBe("(no matches)");
      expect(() => executor.createFile("coverage/new.txt", "blocked")).toThrow(
        "excluded by policy",
      );
      expect(() => executor.createFolder("build/cache")).toThrow(
        "excluded by policy",
      );
      expect(fs.existsSync(path.join(workspace, "coverage", "new.txt"))).toBe(
        false,
      );
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true });
    }
  });
});
