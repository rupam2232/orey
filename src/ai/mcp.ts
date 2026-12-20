import { randomUUID } from "node:crypto";
import { dynamicTool, jsonSchema } from "ai";
import { createMCPClient, type MCPClient } from "@ai-sdk/mcp";
import { StdioMCPTransport } from "@ai-sdk/mcp/mcp-stdio";
import type { ActionTracker } from "./action-tracker";
import { getMcpToolName } from "./mcp-name";
import type { ToolApprovalHandler } from "./tool-approval";
import type { McpConfig, McpServerConfig } from "@/lib/mcp-config";
import {
  readMcpConfig,
  resolveMcpEnvironmentValue,
} from "@/lib/mcp-config";

const MCP_INITIALIZATION_TIMEOUT_MS = 30_000;
const MCP_TOOL_TIMEOUT_MS = 60_000;

export type McpToolConnection = {
  tools: Record<string, ReturnType<typeof dynamicTool>>;
  close: () => Promise<void>;
};

function resolveValues(
  values: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!values) return undefined;
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      resolveMcpEnvironmentValue(value),
    ]),
  );
}

function createMcpClient(
  config: McpServerConfig,
  signal?: AbortSignal,
): Promise<MCPClient> {
  const initializationOptions = {
    timeout: MCP_INITIALIZATION_TIMEOUT_MS,
    maxTotalTimeout: MCP_INITIALIZATION_TIMEOUT_MS,
    ...(signal ? { signal } : {}),
  };
  if (config.type === "local") {
    return createMCPClient({
      initializationOptions,
      transport: new StdioMCPTransport({
        command: config.command,
        args: config.args,
        cwd: config.cwd,
        env: resolveValues(config.env),
        stderr: "ignore",
      }),
    });
  }

  const url = new URL(config.url);
  if (url.username || url.password) {
    throw new Error(
      "Credentials must be supplied with HTTP headers, not URL user info.",
    );
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("MCP HTTP server URLs must use HTTP or HTTPS.");
  }
  if (
    url.protocol === "http:" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname.toLowerCase())
  ) {
    throw new Error("Non-local MCP HTTP servers must use HTTPS.");
  }

  return createMCPClient({
    initializationOptions,
    transport: {
      type: "http",
      url: url.toString(),
      headers: resolveValues(config.headers),
      redirect: "error",
    },
  });
}

function serializeResult(result: unknown): string {
  let serialized: string;
  try {
    serialized = JSON.stringify(result, null, 2) ?? String(result);
  } catch {
    serialized = String(result);
  }
  return serialized.length > 16_000
    ? `${serialized.slice(0, 16_000)}\n…[truncated]`
    : serialized;
}

function isMcpErrorResult(result: unknown): boolean {
  return (
    typeof result === "object" &&
    result !== null &&
    "isError" in result &&
    result.isError === true
  );
}

function toToolArguments(args: unknown): Record<string, unknown> {
  if (args === undefined) return {};
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    throw new Error("MCP tool arguments must be a JSON object.");
  }
  return Object.fromEntries(Object.entries(args));
}

async function closeClients(clients: MCPClient[]): Promise<void> {
  const results = await Promise.allSettled(
    clients.map((client) => client.close()),
  );
  const failures = results.flatMap((result) =>
    result.status === "rejected" ? [String(result.reason)] : [],
  );
  if (failures.length > 0) {
    throw new Error(`Failed to close MCP client(s): ${failures.join("; ")}`);
  }
}

export async function connectMcpServer(
  name: string,
  config: McpServerConfig,
): Promise<string[]> {
  let client: MCPClient;
  try {
    client = await createMcpClient(config);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`MCP server "${name}" failed: ${message}`);
  }
  try {
    const definitions = await client.listTools();
    return definitions.tools.map((toolDefinition) =>
      getMcpToolName(name, toolDefinition.name),
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`MCP server "${name}" failed: ${message}`);
  } finally {
    await client.close();
  }
}

export async function connectMcpTools(
  requestApproval: ToolApprovalHandler,
  tracker: ActionTracker,
  signal?: AbortSignal,
  config: McpConfig = readMcpConfig(),
): Promise<McpToolConnection> {
  const clients: MCPClient[] = [];
  const tools: Record<string, ReturnType<typeof dynamicTool>> = {};

  try {
    for (const [serverName, serverConfig] of Object.entries(config.mcpServers)) {
      if (!serverConfig.enabled) continue;

      let client: MCPClient;
      try {
        client = await createMcpClient(serverConfig, signal);
        clients.push(client);
        const definitions = await client.listTools();
        const availableTools = client.toolsFromDefinitions(definitions);
        const configuredTools = serverConfig.tools;
        const selectedNames = configuredTools.includes("*")
          ? definitions.tools.map((toolDefinition) => toolDefinition.name)
          : configuredTools;

        for (const toolName of selectedNames) {
          const mcpTool = availableTools[toolName];
          const definition = definitions.tools.find(
            (toolDefinition) => toolDefinition.name === toolName,
          );
          if (!mcpTool || !definition) {
            throw new Error(
              `Configured tool "${toolName}" was not found on the server.`,
            );
          }

          const namespacedName = getMcpToolName(
            serverName,
            toolName,
          );
          if (tools[namespacedName]) {
            throw new Error(
              `MCP tool names collide after conversion to provider-safe names: ${namespacedName}`,
            );
          }

          tools[namespacedName] = dynamicTool({
            description: definition.description,
            inputSchema: jsonSchema(definition.inputSchema),
            execute: async (args, options) => {
              const toolArguments = toToolArguments(args);
              const decision = await requestApproval({
                toolName: "mcp_tool",
                toolCallId: options?.toolCallId ?? randomUUID(),
                mcpServerName: serverName,
                mcpToolName: toolName,
                mcpArguments: toolArguments,
                signal: options?.abortSignal,
              });
              if (!decision.approved) {
                return `The user rejected MCP tool ${getMcpToolName(serverName, toolName)}.`;
              }

              try {
                const timeoutSignal = AbortSignal.timeout(
                  MCP_TOOL_TIMEOUT_MS,
                );
                const requestSignal = options.abortSignal
                  ? AbortSignal.any([options.abortSignal, timeoutSignal])
                  : timeoutSignal;
                const result = await client.callTool({
                  name: toolName,
                  arguments: toolArguments,
                  options: {
                    signal: requestSignal,
                    timeout: MCP_TOOL_TIMEOUT_MS,
                    maxTotalTimeout: MCP_TOOL_TIMEOUT_MS,
                  },
                });
                if (isMcpErrorResult(result)) {
                  tracker.updateStatus(decision.action.id, "failed", true);
                } else {
                  tracker.updateStatus(decision.action.id, "executed", true);
                }
                return serializeResult(result);
              } catch (error: unknown) {
                const message =
                  error instanceof Error ? error.message : String(error);
                tracker.updateDetails(decision.action.id, { error: message });
                tracker.updateStatus(decision.action.id, "failed", true);
                throw error;
              }
            },
          });
        }
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`MCP server "${serverName}" failed: ${message}`);
      }
    }

    return {
      tools,
      close: () => closeClients(clients),
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    try {
      await closeClients(clients);
    } catch (closeError: unknown) {
      const closeMessage =
        closeError instanceof Error ? closeError.message : String(closeError);
      throw new Error(`${message}; ${closeMessage}`);
    }
    throw error;
  }
}
