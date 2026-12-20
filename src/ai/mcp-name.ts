import { createHash } from "node:crypto";

const MAX_MCP_TOOL_NAME_LENGTH = 64;

function normalizeNamePart(value: string, fallback: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || fallback
  );
}

export function getMcpToolName(
  serverName: string,
  toolName: string,
): string {
  const name = `mcp_${normalizeNamePart(serverName, "server")}_${normalizeNamePart(toolName, "tool")}`;
  if (name.length <= MAX_MCP_TOOL_NAME_LENGTH) return name;

  const suffix = `_${createHash("sha256")
    .update(serverName)
    .update("\0")
    .update(toolName)
    .digest("hex")
    .slice(0, 8)}`;
  const prefix = name
    .slice(0, MAX_MCP_TOOL_NAME_LENGTH - suffix.length)
    .replace(/_+$/g, "");
  return `${prefix}${suffix}`;
}

export function isMcpToolName(name: string): boolean {
  return name.startsWith("mcp_");
}
