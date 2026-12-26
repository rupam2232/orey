import { describe, expect, it } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  formatWorkspaceMentions,
  getWorkspaceMentionCandidates,
  resolveWorkspaceMentions,
} from "./workspace-mentions";
import { WorkspacePathPolicy } from "./workspace-path-policy";

describe("workspace file mentions", () => {
  it("filters ignored paths from suggestions and resolves explicit references", async () => {
    const workspace = fs.mkdtempSync(
      path.join(os.tmpdir(), "orey-workspace-mentions-"),
    );
    fs.mkdirSync(path.join(workspace, "src", "ai"), { recursive: true });
    fs.mkdirSync(path.join(workspace, "private-data"), { recursive: true });
    fs.mkdirSync(path.join(workspace, "src", "test-support"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(workspace, "docs"), { recursive: true });
    fs.mkdirSync(path.join(workspace, "node_modules"), { recursive: true });
    fs.writeFileSync(
      path.join(workspace, ".gitignore"),
      "private-data/\n*.secret\n",
    );
    fs.writeFileSync(path.join(workspace, "src", "ai", "types.ts"), "export {};");
    fs.writeFileSync(
      path.join(workspace, "src", "ai", "types with spaces.ts"),
      "export {};",
    );
    fs.writeFileSync(path.join(workspace, "src", "main.test.ts"), "test");
    fs.writeFileSync(path.join(workspace, "docs", "ai-notes.md"), "notes");
    fs.writeFileSync(path.join(workspace, "private-data", "secret.ts"), "secret");
    fs.writeFileSync(path.join(workspace, "credentials.secret"), "secret");
    fs.writeFileSync(path.join(workspace, "node_modules", "hidden.ts"), "secret");
    const policy = new WorkspacePathPolicy(workspace);

    try {
      const suggestions = await getWorkspaceMentionCandidates(
        "p",
        workspace,
        policy,
      );
      expect(suggestions.map((candidate) => candidate.path)).not.toContain(
        "private-data/",
      );
      expect(suggestions.map((candidate) => candidate.path)).not.toContain(
        "node_modules/",
      );
      const spacedPathSuggestions = await getWorkspaceMentionCandidates(
        "src/ai/types w",
        workspace,
        policy,
      );
      expect(spacedPathSuggestions.map((candidate) => candidate.path)).toEqual(
        ["src/ai/types with spaces.ts"],
      );
      const aiMatches = await getWorkspaceMentionCandidates(
        "ai",
        workspace,
        policy,
      );
      expect(aiMatches.map((candidate) => candidate.path)).toContain("src/ai/");
      expect(aiMatches.map((candidate) => candidate.path)).toContain(
        "src/ai/types.ts",
      );
      expect(aiMatches.map((candidate) => candidate.path)).toContain(
        "docs/ai-notes.md",
      );
      const testMatches = await getWorkspaceMentionCandidates(
        "test",
        workspace,
        policy,
      );
      expect(testMatches.map((candidate) => candidate.path)).toContain(
        "src/main.test.ts",
      );
      expect(testMatches.map((candidate) => candidate.path)).toContain(
        "src/test-support/",
      );

      const mentions = resolveWorkspaceMentions(
        "Please inspect @src/ai/types.ts and do not read @private-data/secret.ts or @credentials.secret",
        policy,
      );
      expect(mentions).toEqual([
        { path: "src/ai/types.ts", kind: "file" },
      ]);
      expect(formatWorkspaceMentions(mentions)).toContain(
        "File: src/ai/types.ts",
      );
      expect(
        resolveWorkspaceMentions(
          "Inspect @{src/ai/types with spaces.ts}",
          policy,
        ),
      ).toEqual([{ path: "src/ai/types with spaces.ts", kind: "file" }]);
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true });
    }
  });
});
