import fs from "node:fs";
import path from "node:path";
import ignore from "ignore";

export const DEFAULT_AGENT_EXCLUDE_PATTERNS = [
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "*.log",
  ".env*",
];

type ResolvedWorkspacePath = {
  absolutePath: string;
  workspaceRelativePath: string;
  requestedIgnoreRelativePath: string;
  ignoreRelativePath: string;
};

function toPosix(value: string): string {
  return value.split(path.sep).join("/");
}

function isWithin(parent: string, child: string): boolean {
  const relativePath = path.relative(parent, child);
  return (
    relativePath === "" ||
    (relativePath !== ".." &&
      !relativePath.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relativePath))
  );
}

function matchesIgnoredPath(matcher: ReturnType<typeof ignore>, value: string) {
  if (!value || value === ".") return false;
  const normalizedValue =
    process.platform === "win32" ? value.toLowerCase() : value;
  return (
    matcher.ignores(normalizedValue) ||
    matcher.ignores(`${normalizedValue}/__orey_policy_probe__`)
  );
}

function findIgnoreRoot(workspaceRoot: string): string {
  let directory = workspaceRoot;
  while (true) {
    if (fs.existsSync(path.join(directory, ".git"))) return directory;
    const parent = path.dirname(directory);
    if (parent === directory) return workspaceRoot;
    directory = parent;
  }
}

export class WorkspacePathPolicy {
  private readonly workspaceRoot: string;
  private readonly realWorkspaceRoot: string;
  private readonly ignoreRoot: string;
  private readonly realIgnoreRoot: string;
  private readonly configuredPatterns: string[];
  private defaultMatcher = ignore();
  private configuredMatcher = ignore();
  private rootIgnoreMatcher = ignore();
  private ignoreFileSignature = "";

  constructor(workspaceRoot: string, configuredPatterns: string[] = []) {
    this.workspaceRoot = path.resolve(workspaceRoot);
    this.realWorkspaceRoot = fs.realpathSync(this.workspaceRoot);
    this.ignoreRoot = findIgnoreRoot(this.realWorkspaceRoot);
    this.realIgnoreRoot = fs.realpathSync(this.ignoreRoot);
    this.configuredPatterns = configuredPatterns;
    this.refreshIgnoreMatcher();
  }

  private refreshIgnoreMatcher(): void {
    const ignoreFile = path.join(this.ignoreRoot, ".gitignore");
    let signature = "missing";
    let contents = "";

    try {
      const stats = fs.statSync(ignoreFile);
      signature = `${stats.mtimeMs}:${stats.size}`;
      if (signature === this.ignoreFileSignature) return;
      contents = fs.readFileSync(ignoreFile, "utf8");
    } catch (error: unknown) {
      if (
        !(error instanceof Error && "code" in error && error.code === "ENOENT")
      ) {
        throw error;
      }
    }

    const normalizePattern = (pattern: string) =>
      process.platform === "win32" ? pattern.toLowerCase() : pattern;
    this.defaultMatcher = ignore().add(
      DEFAULT_AGENT_EXCLUDE_PATTERNS.map(normalizePattern),
    );
    this.configuredMatcher = ignore().add(
      this.configuredPatterns.map(normalizePattern),
    );
    this.rootIgnoreMatcher = ignore().add(normalizePattern(contents));
    this.ignoreFileSignature = signature;
  }

  private isWorkspacePatternIgnored(relativePath: string): boolean {
    return (
      matchesIgnoredPath(this.defaultMatcher, relativePath) ||
      matchesIgnoredPath(this.configuredMatcher, relativePath)
    );
  }

  private resolvePath(relativePath: string): ResolvedWorkspacePath {
    const absolutePath = path.resolve(this.workspaceRoot, relativePath);
    if (!isWithin(this.workspaceRoot, absolutePath)) {
      throw new Error(`Path escapes workspace: ${relativePath}`);
    }

    let existingAncestor = absolutePath;
    const suffix: string[] = [];
    while (true) {
      try {
        fs.lstatSync(existingAncestor);
        break;
      } catch (error: unknown) {
        if (
          !(error instanceof Error && "code" in error && error.code === "ENOENT")
        ) {
          throw error;
        }
        const parent = path.dirname(existingAncestor);
        if (parent === existingAncestor) {
          throw new Error(`Could not resolve workspace path: ${relativePath}`);
        }
        suffix.unshift(path.basename(existingAncestor));
        existingAncestor = parent;
      }
    }

    const realAncestor = fs.realpathSync(existingAncestor);
    const resolvedAbsolutePath = path.resolve(realAncestor, ...suffix);
    if (!isWithin(this.realWorkspaceRoot, resolvedAbsolutePath)) {
      throw new Error(`Path escapes workspace: ${relativePath}`);
    }

    const normalizedWorkspacePath = toPosix(
      path.relative(this.realWorkspaceRoot, resolvedAbsolutePath),
    );
    const ignoreRelativePath = isWithin(
      this.realIgnoreRoot,
      resolvedAbsolutePath,
    )
      ? toPosix(path.relative(this.realIgnoreRoot, resolvedAbsolutePath))
      : "";

    return {
      absolutePath: resolvedAbsolutePath,
      workspaceRelativePath: normalizedWorkspacePath,
      requestedIgnoreRelativePath: isWithin(
        this.ignoreRoot,
        path.resolve(this.workspaceRoot, relativePath),
      )
        ? toPosix(
            path.relative(
              this.ignoreRoot,
              path.resolve(this.workspaceRoot, relativePath),
            ),
          )
        : "",
      ignoreRelativePath,
    };
  }

  isExcluded(relativePath: string): boolean {
    this.refreshIgnoreMatcher();
    try {
      const resolved = this.resolvePath(relativePath);
      const requestedPath = toPosix(
        path.normalize(relativePath).replace(/^\.[\\/]/, ""),
      ).replace(/\/+$/, "");
      return (
        this.isWorkspacePatternIgnored(requestedPath) ||
        this.isWorkspacePatternIgnored(resolved.workspaceRelativePath) ||
        (resolved.requestedIgnoreRelativePath !== "" &&
          matchesIgnoredPath(
            this.rootIgnoreMatcher,
            resolved.requestedIgnoreRelativePath,
          )) ||
        (resolved.ignoreRelativePath !== "" &&
          matchesIgnoredPath(
            this.rootIgnoreMatcher,
            resolved.ignoreRelativePath,
          ))
      );
    } catch {
      return true;
    }
  }

  isExcludedAbsolute(absolutePath: string): boolean {
    this.refreshIgnoreMatcher();
    try {
      const realPath = fs.realpathSync(absolutePath);
      const filesystemRoot = path.parse(realPath).root;
      const filesystemRelativePath = toPosix(
        path.relative(filesystemRoot, realPath),
      );
      if (matchesIgnoredPath(this.defaultMatcher, filesystemRelativePath)) {
        return true;
      }

      if (isWithin(this.workspaceRoot, absolutePath)) {
        const workspaceRelativePath = toPosix(
          path.relative(this.workspaceRoot, absolutePath),
        );
        if (
          matchesIgnoredPath(this.configuredMatcher, workspaceRelativePath)
        ) {
          return true;
        }
      }
      if (isWithin(this.realWorkspaceRoot, realPath)) {
        const realWorkspaceRelativePath = toPosix(
          path.relative(this.realWorkspaceRoot, realPath),
        );
        if (
          matchesIgnoredPath(
            this.configuredMatcher,
            realWorkspaceRelativePath,
          )
        ) {
          return true;
        }
      }

      const requestedPath = path.resolve(absolutePath);
      if (isWithin(this.realIgnoreRoot, requestedPath)) {
        const requestedIgnorePath = toPosix(
          path.relative(this.realIgnoreRoot, requestedPath),
        );
        if (
          matchesIgnoredPath(this.rootIgnoreMatcher, requestedIgnorePath)
        ) {
          return true;
        }
      }
      if (isWithin(this.realIgnoreRoot, realPath)) {
        const ignoreRelativePath = toPosix(
          path.relative(this.realIgnoreRoot, realPath),
        );
        if (matchesIgnoredPath(this.rootIgnoreMatcher, ignoreRelativePath)) {
          return true;
        }
      }
      return false;
    } catch {
      return true;
    }
  }

  assertAllowed(relativePath: string, operation: string): string {
    const resolved = this.resolvePath(relativePath);
    this.refreshIgnoreMatcher();
    const requestedPath = toPosix(
      path.normalize(relativePath).replace(/^\.[\\/]/, ""),
    ).replace(/\/+$/, "");
    if (
      this.isWorkspacePatternIgnored(requestedPath) ||
      this.isWorkspacePatternIgnored(resolved.workspaceRelativePath) ||
      (resolved.requestedIgnoreRelativePath !== "" &&
        matchesIgnoredPath(
          this.rootIgnoreMatcher,
          resolved.requestedIgnoreRelativePath,
        )) ||
      (resolved.ignoreRelativePath !== "" &&
        matchesIgnoredPath(
          this.rootIgnoreMatcher,
          resolved.ignoreRelativePath,
        ))
    ) {
      throw new Error(
        `${operation}: path is excluded by policy: ${relativePath}`,
      );
    }
    return resolved.absolutePath;
  }

  assertAbsoluteAllowed(absolutePath: string, operation: string): void {
    if (this.isExcludedAbsolute(absolutePath)) {
      throw new Error(
        `${operation}: path is excluded by policy: ${absolutePath}`,
      );
    }
  }

  resolveAllowedPath(relativePath: string): string {
    return this.assertAllowed(relativePath, "workspace access");
  }

  relativePath(absolutePath: string): string {
    if (!isWithin(this.realWorkspaceRoot, absolutePath)) {
      throw new Error(`Path escapes workspace: ${absolutePath}`);
    }
    return toPosix(path.relative(this.realWorkspaceRoot, absolutePath));
  }
}
