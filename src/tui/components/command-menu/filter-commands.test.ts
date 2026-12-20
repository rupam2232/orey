import { describe, expect, it } from "bun:test";
import { filterCommands } from "./filter-commands";
import type { Skill } from "@/lib/skills";

const skill: Skill = {
  name: "test-changes",
  description: "Runs relevant tests for a change.",
  filePath: "C:\\workspace\\.agents\\skills\\test-changes\\SKILL.md",
  scope: "workspace",
  instructions: "Run the tests.",
};

describe("filterCommands", () => {
  it("includes matching skills as slash commands without shadowing built-ins", () => {
    const commands = filterCommands("/", [
      skill,
      { ...skill, name: "new", description: "A skill named like a built-in." },
    ]);

    expect(commands.map(({ name }) => name)).toContain("test-changes");
    expect(commands.find(({ name }) => name === "test-changes")?.value).toBe(
      "/test-changes",
    );
    expect(commands.filter(({ name }) => name === "new")).toHaveLength(1);
  });
});
