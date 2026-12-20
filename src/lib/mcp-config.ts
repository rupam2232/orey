import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { z } from "zod";
import { OREY_PATHS, ensureOreyBaseDirs } from "@/constants/paths";

const serverOptions = {
  enabled: z.boolean().default(true),
  tools: z.array(z.string().min(1)).default(["*"]),
};

const localServerSchema = z.object({
  type: z.literal("local"),
  command: z.string().min(1),
  args: z.array(z.string()).optional(),
  cwd: z.string().optional(),
  env: z.record(z.string(), z.string()).optional(),
  ...serverOptions,
}).strict();

const httpServerSchema = z.object({
  type: z.literal("http"),
  url: z.string().url(),
  headers: z.record(z.string(), z.string()).optional(),
  ...serverOptions,
}).strict();

const mcpConfigSchema = z.object({
  mcpServers: z.record(
    z.string().min(1),
    z.discriminatedUnion("type", [localServerSchema, httpServerSchema]),
  ),
}).strict();

export type LocalMcpServerConfig = z.infer<typeof localServerSchema>;
export type HttpMcpServerConfig = z.infer<typeof httpServerSchema>;
export type McpServerConfig =
  | LocalMcpServerConfig
  | HttpMcpServerConfig;
export type McpConfig = z.infer<typeof mcpConfigSchema>;

export function getMcpConfigPath(): string {
  return OREY_PATHS.mcpConfigFile;
}

export function parseMcpConfig(value: unknown): McpConfig {
  const parsed = mcpConfigSchema.safeParse(value);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid MCP config: ${issues}`);
  }
  return parsed.data;
}

export function readMcpConfig(): McpConfig {
  if (!existsSync(OREY_PATHS.mcpConfigFile)) {
    return { mcpServers: {} };
  }

  let value: unknown;
  try {
    value = JSON.parse(readFileSync(OREY_PATHS.mcpConfigFile, "utf8"));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not read ${OREY_PATHS.mcpConfigFile}: ${message}`,
    );
  }

  try {
    return parseMcpConfig(value);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${OREY_PATHS.mcpConfigFile}: ${message}`);
  }
}

export function writeMcpConfig(config: McpConfig): void {
  const validated = parseMcpConfig(config);
  ensureOreyBaseDirs();
  writeFileSync(
    OREY_PATHS.mcpConfigFile,
    JSON.stringify(validated, null, 2),
    { encoding: "utf8", mode: 0o600 },
  );
}

export function removeMcpServer(name: string): void {
  const config = readMcpConfig();
  if (!config.mcpServers[name]) {
    throw new Error(`Unknown MCP server: ${name}`);
  }
  delete config.mcpServers[name];
  writeMcpConfig(config);
}

export function openMcpConfigFile(): Promise<void> {
  writeMcpConfig(readMcpConfig());

  const command =
    process.platform === "win32"
      ? "explorer.exe"
      : process.platform === "darwin"
        ? "open"
        : "xdg-open";

  return new Promise((resolve, reject) => {
    const opener = spawn(command, [OREY_PATHS.mcpConfigFile], {
      detached: true,
      stdio: "ignore",
    });
    opener.once("error", reject);
    opener.once("spawn", () => {
      opener.unref();
      resolve();
    });
  });
}

export function setMcpServerEnabled(name: string, enabled: boolean): void {
  const config = readMcpConfig();
  const server = config.mcpServers[name];
  if (!server) throw new Error(`Unknown MCP server: ${name}`);
  config.mcpServers[name] = { ...server, enabled };
  writeMcpConfig(config);
}

export function resolveMcpEnvironmentValue(
  value: string,
  environment: NodeJS.ProcessEnv = process.env,
): string {
  return value.replace(
    /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g,
    (_match, name: string) => {
      const resolved = environment[name];
      if (resolved === undefined) {
        throw new Error(`MCP environment variable is not set: ${name}`);
      }
      return resolved;
    },
  );
}
