import { describe, expect, it } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  discoverSkills,
  findSkillInvocation,
  formatSkillCatalog,
  formatSkillInstructions,
  readSkillResource,
  resolveActiveSkill,
} from "./skills";

function createTempDirectory(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "orey-skills-test-"));
}

function writeSkill(
  root: string,
  folder: string,
  name: string,
  description: string,
  body = "# Instructions\n\nFollow the workflow.",
): string {
  const skillDirectory = path.join(root, folder);
  fs.mkdirSync(skillDirectory, { recursive: true });
  const filePath = path.join(skillDirectory, "SKILL.md");
  fs.writeFileSync(
    filePath,
    `---\nname: ${name}\ndescription: >-\n  ${description}\n---\n\n${body}\n`,
  );
  return filePath;
}

describe("Agent Skills", () => {
  it("discovers project and global skills, preferring workspace duplicates", () => {
    const tempDirectory = createTempDirectory();
    const workspace = path.join(tempDirectory, "workspace");
    const home = path.join(tempDirectory, "home");
    const workspaceSkills = path.join(workspace, ".agents", "skills");
    const legacyWorkspaceSkills = path.join(workspace, ".agent", "skills");
    const globalSkills = path.join(home, ".agents", "skills");
    const legacyGlobalSkills = path.join(home, ".agent", "skills");
    fs.mkdirSync(workspaceSkills, { recursive: true });
    fs.mkdirSync(legacyWorkspaceSkills, { recursive: true });
    fs.mkdirSync(globalSkills, { recursive: true });
    fs.mkdirSync(legacyGlobalSkills, { recursive: true });

    try {
      writeSkill(
        workspaceSkills,
        "test-changes",
        "test-changes",
        "Runs the relevant project tests.",
      );
      writeSkill(
        globalSkills,
        "test-changes",
        "test-changes",
        "Global version of the test skill.",
      );
      writeSkill(
        globalSkills,
        "release-notes",
        "release-notes",
        "Summarizes changes for release notes.",
      );
      writeSkill(
        legacyWorkspaceSkills,
        "workspace-legacy",
        "workspace-legacy",
        "A skill in the legacy workspace location.",
      );
      writeSkill(
        legacyGlobalSkills,
        "global-legacy",
        "global-legacy",
        "A skill in the legacy global location.",
      );
      writeSkill(
        legacyGlobalSkills,
        "test-changes",
        "test-changes",
        "A duplicate in the legacy global location.",
      );

      const discovery = discoverSkills(workspace, home);
      expect(discovery.skills.map((skill) => skill.name)).toEqual([
        "global-legacy",
        "release-notes",
        "test-changes",
        "workspace-legacy",
      ]);
      expect(
        discovery.skills.find((skill) => skill.name === "test-changes")?.scope,
      ).toBe("workspace");
      expect(discovery.issues).toHaveLength(2);
      expect(formatSkillCatalog(discovery)).toContain(
        "test-changes: Runs the relevant project tests.",
      );
    } finally {
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    }
  });

  it("finds repository-root skills when Orey starts in a nested directory", () => {
    const tempDirectory = createTempDirectory();
    const repository = path.join(tempDirectory, "repository");
    const nestedDirectory = path.join(repository, "packages", "app");
    fs.mkdirSync(path.join(repository, ".git"), { recursive: true });
    fs.mkdirSync(nestedDirectory, { recursive: true });
    writeSkill(
      path.join(repository, ".agents", "skills"),
      "repository-skill",
      "repository-skill",
      "A repository-wide skill.",
    );
    writeSkill(
      path.join(tempDirectory, ".agents", "skills"),
      "outside-skill",
      "outside-skill",
      "A skill outside the repository.",
    );

    try {
      const discovery = discoverSkills(
        nestedDirectory,
        path.join(tempDirectory, "home"),
      );
      expect(discovery.skills.map((skill) => skill.name)).toEqual([
        "repository-skill",
      ]);
    } finally {
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    }
  });

  it("parses slash invocations and loads skill resources within the skill folder", () => {
    const tempDirectory = createTempDirectory();
    const workspace = path.join(tempDirectory, "workspace");
    const home = path.join(tempDirectory, "home");
    const skillsRoot = path.join(workspace, ".agents", "skills");
    fs.mkdirSync(skillsRoot, { recursive: true });

    try {
      const filePath = writeSkill(
        skillsRoot,
        "test-changes",
        "test-changes",
        "Runs the relevant project tests.",
      );
      const skill = discoverSkills(workspace, home).skills[0]!;
      fs.mkdirSync(path.join(path.dirname(filePath), "references"));
      fs.writeFileSync(
        path.join(path.dirname(filePath), "references", "guide.md"),
        "Supporting instructions.",
      );

      const reservedNames = new Set(["new"]);
      expect(
        findSkillInvocation(
          "/test-changes run unit tests",
          [skill],
          reservedNames,
        ),
      ).toEqual({ skill });
      expect(
        findSkillInvocation("/unknown", [skill], reservedNames),
      ).toBeUndefined();
      expect(
        findSkillInvocation("/new", [skill], reservedNames),
      ).toBeUndefined();
      expect(
        resolveActiveSkill("/test-changes", [skill], reservedNames),
      ).toEqual(skill);
      expect(
        resolveActiveSkill(
          "Continue the same task",
          [skill],
          reservedNames,
          skill.name,
        ),
      ).toEqual(skill);
      const replacementSkill = { ...skill, name: "release-notes" };
      expect(
        resolveActiveSkill(
          "/release-notes",
          [skill, replacementSkill],
          reservedNames,
          skill.name,
        ),
      ).toEqual(replacementSkill);
      expect(
        resolveActiveSkill(
          "Continue",
          [skill],
          reservedNames,
          "removed-skill",
        ),
      ).toBeUndefined();
      expect(formatSkillInstructions(skill)).toContain(
        "Follow the workflow.",
      );
      expect(readSkillResource(skill, "references/guide.md")).toBe(
        "Supporting instructions.",
      );
      expect(() => readSkillResource(skill, "../outside.md")).toThrow(
        "must stay inside the skill folder",
      );
    } finally {
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    }
  });

  it("reports invalid skill metadata without preventing other skills from loading", () => {
    const tempDirectory = createTempDirectory();
    const workspace = path.join(tempDirectory, "workspace");
    const home = path.join(tempDirectory, "home");
    const skillsRoot = path.join(workspace, ".agents", "skills");
    fs.mkdirSync(path.join(skillsRoot, "broken-skill"), { recursive: true });
    fs.writeFileSync(
      path.join(skillsRoot, "broken-skill", "SKILL.md"),
      "---\nname: broken-skill\n---\nInstructions",
    );
    writeSkill(
      skillsRoot,
      "valid-skill",
      "valid-skill",
      "A valid test skill.",
    );

    try {
      const discovery = discoverSkills(workspace, home);
      expect(discovery.skills.map((skill) => skill.name)).toEqual([
        "valid-skill",
      ]);
      expect(discovery.issues[0]).toContain("Invalid skill at");
      expect(discovery.issues[0]).toContain("description");
    } finally {
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    }
  });

  it("does not load workspace skills excluded by the root gitignore", () => {
    const tempDirectory = createTempDirectory();
    const workspace = path.join(tempDirectory, "workspace");
    const skillsRoot = path.join(workspace, ".agents", "skills");
    fs.mkdirSync(skillsRoot, { recursive: true });
    fs.writeFileSync(
      path.join(workspace, ".gitignore"),
      ".agents/skills/ignored-skill/\n",
    );
    writeSkill(
      skillsRoot,
      "ignored-skill",
      "ignored-skill",
      "This skill must not be loaded.",
    );
    writeSkill(
      skillsRoot,
      "visible-skill",
      "visible-skill",
      "This skill remains available.",
    );

    try {
      const discovery = discoverSkills(
        workspace,
        path.join(tempDirectory, "home"),
      );
      expect(discovery.skills.map((skill) => skill.name)).toEqual([
        "visible-skill",
      ]);
    } finally {
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    }
  });
});
