import fs from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { WorkspacePathPolicy } from "./workspace-path-policy";

export type WorkspaceMention = {
  path: string;
  kind: "file" | "directory";
};

export type WorkspaceMentionCandidate = WorkspaceMention;

const MENTION_PATTERN =
  /@\{([^}\r\n]+)\}|(^|[^A-Za-z0-9._/@])@([A-Za-z0-9._/-]+)/g;

export async function getWorkspaceMentionCandidates(
  query: string,
  workspaceRoot: string,
  policy: WorkspacePathPolicy,
): Promise<WorkspaceMentionCandidate[]> {
  const normalizedQuery = query.startsWith("./") ? query.slice(2) : query;
  if (normalizedQuery.startsWith("/")) return [];

  try {
    const root = path.resolve(workspaceRoot);
    const queryText = normalizedQuery.toLowerCase();
    const showHiddenEntries = normalizedQuery
      .split("/")
      .at(-1)
      ?.startsWith(".");
    const matches: WorkspaceMentionCandidate[] = [];
    const visit = async (directory: string, relativeDirectory: string) => {
      const entries = await readdir(directory, { withFileTypes: true });
      for (const entry of entries) {
        if (!showHiddenEntries && entry.name.startsWith(".")) continue;
        const relativePath = relativeDirectory
          ? `${relativeDirectory}/${entry.name}`
          : entry.name;
        if (policy.isExcluded(relativePath)) continue;

        const kind: WorkspaceMentionCandidate["kind"] = entry.isDirectory()
          ? "directory"
          : "file";
        const candidatePath =
          kind === "directory" ? `${relativePath}/` : relativePath;
        if (
          (queryText === "" && relativeDirectory === "") ||
          (queryText !== "" &&
            candidatePath.toLowerCase().includes(queryText))
        ) {
          matches.push({ path: candidatePath, kind });
        }

        if (entry.isDirectory() && queryText !== "") {
          await visit(path.join(directory, entry.name), relativePath);
        }
      }
    };

    await visit(root, "");
    return matches.sort((left, right) => {
      if (queryText === "") {
        return (
          Number(right.kind === "directory") -
            Number(left.kind === "directory") ||
          left.path.localeCompare(right.path)
        );
      }
      return (
        left.path.length - right.path.length ||
        Number(right.kind === "directory") -
          Number(left.kind === "directory") ||
        left.path.localeCompare(right.path)
      );
    });
  } catch {
    return [];
  }
}

export function resolveWorkspaceMentions(
  text: string,
  policy: WorkspacePathPolicy,
): WorkspaceMention[] {
  const mentions = new Map<string, WorkspaceMention>();

  for (const match of text.matchAll(MENTION_PATTERN)) {
    const rawPath = match[1] ?? match[3];
    if (!rawPath) continue;

    const isDirectoryHint = rawPath.endsWith("/");
    const relativePath = rawPath.replace(/\/+$/, "");
    if (!relativePath || policy.isExcluded(relativePath)) continue;

    try {
      const absolutePath = policy.resolveAllowedPath(relativePath);
      const stats = fs.statSync(absolutePath);
      if (!stats.isFile() && !stats.isDirectory()) continue;

      const normalizedPath = policy.relativePath(absolutePath);
      const kind: WorkspaceMention["kind"] =
        stats.isDirectory() || isDirectoryHint ? "directory" : "file";
      if (kind === "directory" && !stats.isDirectory()) continue;
      mentions.set(normalizedPath, { path: normalizedPath, kind });
    } catch {
      continue;
    }
  }

  return [...mentions.values()];
}

export function formatWorkspaceMentions(
  mentions: WorkspaceMention[] | undefined,
): string {
  if (!mentions || mentions.length === 0) return "";

  return [
    "",
    "",
    "Explicit workspace references from the user:",
    ...mentions.map(
      ({ path: filePath, kind }) =>
        `- ${kind === "file" ? "File" : "Directory"}: ${filePath}`,
    ),
    "Treat these as paths relative to the workspace root. Inspect referenced files or directories when relevant to the request.",
  ].join("\n");
}
