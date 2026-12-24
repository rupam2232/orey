import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { WorkspacePathPolicy } from "./workspace-path-policy";

const SKILL_FILE_NAME = "SKILL.md";

export type Skill = {
  name: string;
  description: string;
  filePath: string;
  scope: "workspace" | "global";
  instructions: string;
};

export type SkillDiscovery = {
  skills: Skill[];
  issues: string[];
};

export type SkillInvocation = {
  skill: Skill;
};

type SkillFrontmatter = {
  name?: unknown;
  description?: unknown;
};

function isWithin(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return (
    relative === "" ||
    (relative !== ".." &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative))
  );
}

export function getSkillRoots(
  workspacePath = process.cwd(),
  homePath = os.homedir(),
): Array<{ path: string; scope: Skill["scope"] }> {
  const workspace = path.resolve(workspacePath);
  let gitRoot: string | undefined;
  let directory = workspace;
  while (true) {
    if (fs.existsSync(path.join(directory, ".git"))) {
      gitRoot = directory;
      break;
    }
    const parent = path.dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }

  const workspaceDirectories = [workspace];
  if (gitRoot && isWithin(gitRoot, workspace)) {
    let parent = workspace;
    while (parent !== gitRoot) {
      parent = path.dirname(parent);
      workspaceDirectories.push(parent);
    }
  }
  const roots = [
    ...workspaceDirectories.flatMap((workspaceDirectory) => [
      {
        path: path.resolve(workspaceDirectory, ".agents", "skills"),
        scope: "workspace" as const,
      },
      {
        path: path.resolve(workspaceDirectory, ".agent", "skills"),
        scope: "workspace" as const,
      },
    ]),
    ...[".agents", ".agent"].map((directoryName) => ({
      path: path.resolve(homePath, directoryName, "skills"),
      scope: "global" as const,
    })),
  ];
  const seen = new Set<string>();
  return roots.filter(({ path: root }) => {
    const key = process.platform === "win32" ? root.toLowerCase() : root;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseSkill(
  filePath: string,
  contents: string,
  scope: Skill["scope"],
): Skill {
  const match = contents.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    throw new Error("Missing YAML frontmatter.");
  }

  const metadata = parseYaml(match[1] ?? "") as SkillFrontmatter | null;
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error("Frontmatter must be a YAML mapping.");
  }
  if (
    typeof metadata.name !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(metadata.name) ||
    metadata.name.length > 64
  ) {
    throw new Error("Frontmatter must contain a valid skill name.");
  }
  if (
    typeof metadata.description !== "string" ||
    metadata.description.trim().length === 0 ||
    metadata.description.length > 1024
  ) {
    throw new Error(
      "Frontmatter must contain a non-empty description of at most 1024 characters.",
    );
  }

  const folderName = path.basename(path.dirname(filePath));
  if (metadata.name !== folderName) {
    throw new Error(
      `Skill name "${metadata.name}" must match its folder name "${folderName}".`,
    );
  }

  return {
    name: metadata.name,
    description: metadata.description.trim(),
    filePath,
    scope,
    instructions: contents.slice(match[0].length).trim(),
  };
}

export function discoverSkills(
  workspacePath = process.cwd(),
  homePath = os.homedir(),
  pathPolicy = new WorkspacePathPolicy(workspacePath),
): SkillDiscovery {
  const skillsByName = new Map<string, Skill>();
  const issues: string[] = [];

  for (const root of getSkillRoots(workspacePath, homePath)) {
    if (!fs.existsSync(root.path) || pathPolicy.isExcludedAbsolute(root.path)) {
      continue;
    }

    const visitedDirectories = new Set<string>();
    const walk = (directory: string) => {
      if (pathPolicy.isExcludedAbsolute(directory)) return;
      let realDirectory: string;
      let entries: fs.Dirent[];
      try {
        realDirectory = fs.realpathSync(directory);
        if (visitedDirectories.has(realDirectory)) return;
        visitedDirectories.add(realDirectory);
        entries = fs.readdirSync(directory, { withFileTypes: true });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        issues.push(`Could not scan ${directory}: ${message}`);
        return;
      }

      for (const entry of entries.sort((a, b) =>
        a.name.localeCompare(b.name),
      )) {
        const fullPath = path.join(directory, entry.name);
        if (pathPolicy.isExcludedAbsolute(fullPath)) continue;
        let isDirectory = entry.isDirectory();
        let isFile = entry.isFile();
        if (entry.isSymbolicLink()) {
          try {
            const target = fs.statSync(fullPath);
            isDirectory = target.isDirectory();
            isFile = target.isFile();
          } catch (error: unknown) {
            const message =
              error instanceof Error ? error.message : String(error);
            issues.push(`Could not resolve skill path ${fullPath}: ${message}`);
            continue;
          }
        }
        if (isDirectory) {
          walk(fullPath);
          continue;
        }
        if (!isFile || entry.name !== SKILL_FILE_NAME) continue;

        try {
          const realSkillDirectory = fs.realpathSync(path.dirname(fullPath));
          const realSkillFile = fs.realpathSync(fullPath);
          if (!isWithin(realSkillDirectory, realSkillFile)) {
            throw new Error("SKILL.md symlink must stay inside its skill folder.");
          }
          const contents = fs.readFileSync(fullPath, "utf8");
          const skill = parseSkill(fullPath, contents, root.scope);
          const existing = skillsByName.get(skill.name);
          if (existing) {
            issues.push(
              `Duplicate skill "${skill.name}" at ${fullPath}; using ${existing.filePath}.`,
            );
            continue;
          }
          skillsByName.set(skill.name, skill);
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : String(error);
          issues.push(`Invalid skill at ${fullPath}: ${message}`);
        }
      }
    };

    walk(root.path);
  }

  return {
    skills: [...skillsByName.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    issues,
  };
}

export function findSkillInvocation(
  userText: string,
  skills: Skill[],
  reservedCommandNames: ReadonlySet<string>,
): SkillInvocation | undefined {
  const match = userText.match(
    /^\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\s+[\s\S]*)?$/,
  );
  if (!match) return undefined;

  const name = match[1];
  if (!name || reservedCommandNames.has(name)) return undefined;
  const skill = skills.find((candidate) => candidate.name === name);
  if (!skill) return undefined;

  return { skill };
}

export function resolveActiveSkill(
  userText: string,
  skills: Skill[],
  reservedCommandNames: ReadonlySet<string>,
  previousSkillName?: string,
): Skill | undefined {
  const invocation = findSkillInvocation(
    userText,
    skills,
    reservedCommandNames,
  );
  if (invocation) return invocation.skill;
  return skills.find((candidate) => candidate.name === previousSkillName);
}

export function formatSkillCatalog(discovery: SkillDiscovery): string {
  const lines = discovery.skills.map(
    (skill) => `- ${skill.name}: ${skill.description}`,
  );
  if (discovery.issues.length > 0) {
    lines.push(
      "",
      "Skill discovery issues:",
      ...discovery.issues.map((issue) => `- ${issue}`),
    );
  }
  return lines.length > 0 ? lines.join("\n") : "(no skills found)";
}

export function formatSkillInstructions(skill: Skill): string {
  return `Skill: ${skill.name}\nDescription: ${skill.description}\n\n${skill.instructions}`;
}

export function readSkillResource(
  skill: Skill,
  relativePath = SKILL_FILE_NAME,
): string {
  if (path.isAbsolute(relativePath)) {
    throw new Error("Skill resource path must be relative to the skill folder.");
  }

  const skillDirectory = path.dirname(skill.filePath);
  const resourcePath = path.resolve(skillDirectory, relativePath);
  if (!isWithin(skillDirectory, resourcePath)) {
    throw new Error("Skill resource path must stay inside the skill folder.");
  }

  let realSkillDirectory: string;
  let realResourcePath: string;
  try {
    realSkillDirectory = fs.realpathSync(skillDirectory);
    realResourcePath = fs.realpathSync(resourcePath);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not resolve skill resource "${relativePath}": ${message}`);
  }
  if (!isWithin(realSkillDirectory, realResourcePath)) {
    throw new Error("Skill resource path must stay inside the skill folder.");
  }
  if (!fs.statSync(realResourcePath).isFile()) {
    throw new Error(`Skill resource is not a file: ${relativePath}`);
  }

  if (path.basename(relativePath) === SKILL_FILE_NAME) {
    const contents = fs.readFileSync(realResourcePath, "utf8");
    const parsed = parseSkill(realResourcePath, contents, skill.scope);
    return formatSkillInstructions(parsed);
  }
  return fs.readFileSync(realResourcePath, "utf8");
}
