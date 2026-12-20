import { describe, expect, it } from "bun:test";
import {
  parseMcpConfig,
  resolveMcpEnvironmentValue,
} from "./mcp-config";

describe("MCP config", () => {
  it("parses local and HTTP server definitions with safe defaults", () => {
    const config = parseMcpConfig({
      mcpServers: {
        filesystem: {
          type: "local",
          command: "npx",
          args: [
            "-y",
            "@modelcontextprotocol/server-filesystem",
            "D:\\workspace",
          ],
        },
        stitch: {
          type: "http",
          url: "https://example.test/mcp",
          tools: ["search"],
        },
      },
    });

    expect(config.mcpServers.filesystem?.enabled).toBe(true);
    expect(config.mcpServers.filesystem?.tools).toEqual(["*"]);
    expect(config.mcpServers.stitch?.tools).toEqual(["search"]);
  });

  it("reports invalid server definitions", () => {
    expect(() =>
      parseMcpConfig({
        mcpServers: {
          invalid: { type: "remote", command: "server" },
        },
      }),
    ).toThrow("Invalid MCP config");
  });

  it("resolves environment references and reports missing values", () => {
    expect(
      resolveMcpEnvironmentValue("Bearer ${MCP_TOKEN}", {
        MCP_TOKEN: "test-token",
      }),
    ).toBe("Bearer test-token");
    expect(() =>
      resolveMcpEnvironmentValue("${MISSING_TOKEN}", {}),
    ).toThrow("MCP environment variable is not set: MISSING_TOKEN");
  });
});
