import { describe, expect, it } from "bun:test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { ActionTracker } from "./action-tracker";
import {
  connectMcpServer,
  connectMcpTools,
} from "./mcp";
import { getMcpToolName } from "./mcp-name";
import { ToolApprovalGate } from "./tool-approval";
import type { ToolApprovalHandler } from "./tool-approval";
import type { McpConfig } from "@/lib/mcp-config";

const localServer = `
const readline = require("node:readline");
const input = readline.createInterface({ input: process.stdin });
function send(message) {
  process.stdout.write(JSON.stringify(message) + "\\n");
}
input.on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  if (message.method === "initialize") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        protocolVersion: message.params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: "test-server", version: "1.0.0" }
      }
    });
  } else if (message.method === "tools/list") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        tools: [
          {
            name: "echo",
            description: "Return the supplied value",
            inputSchema: {
              type: "object",
              properties: { value: { type: "string" } },
              required: ["value"]
            }
          },
          {
            name: "no_args",
            description: "Run without arguments",
            inputSchema: { type: "object", properties: {} }
          }
        ]
      }
    });
  } else if (message.method === "tools/call") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        content: [{
          type: "text",
          text: message.params.arguments?.value ?? "no-args"
        }]
      }
    });
  } else {
    send({
      jsonrpc: "2.0",
      id: message.id,
      error: { code: -32601, message: "Method not found" }
    });
  }
});
`;

describe("MCP tool connection", () => {
  it("uses provider-safe names and rejects remote plaintext HTTP", async () => {
    expect(getMcpToolName("test server", "read/file")).toBe(
      "mcp_test_server_read_file",
    );
    const longName = getMcpToolName("s".repeat(80), "t".repeat(80));
    expect(longName).toMatch(/^mcp_[a-z0-9_]+_[a-f0-9]{8}$/);
    expect(longName.length).toBeLessThanOrEqual(64);
    expect(longName).toBe(getMcpToolName("s".repeat(80), "t".repeat(80)));
    await expect(
      connectMcpServer("remote", {
        type: "http",
        url: "http://example.test/mcp",
        enabled: true,
        tools: ["*"],
      }),
    ).rejects.toThrow("Non-local MCP HTTP servers must use HTTPS.");
  });

  it("does not leak local server startup output into the parent process", async () => {
    const noisyServer = `
process.stderr.write("MCP_STDERR_SENTINEL\\n");
console.log("MCP_STDOUT_SENTINEL");
${localServer}
`;
    const moduleUrl = new URL("./mcp.ts", import.meta.url).href;
    const script = `
import { connectMcpServer } from ${JSON.stringify(moduleUrl)};
await connectMcpServer("local", {
  type: "local",
  command: process.execPath,
  args: ["-e", ${JSON.stringify(noisyServer.replace(/\r?\n/g, " "))}],
  enabled: true,
  tools: ["*"]
});
`;
    const output = await new Promise<{
      code: number | null;
      stdout: string;
      stderr: string;
    }>((resolve, reject) => {
      const child = spawn(process.execPath, ["-e", script], {
        cwd: process.cwd(),
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";
      child.stdout?.setEncoding("utf8");
      child.stderr?.setEncoding("utf8");
      child.stdout?.on("data", (chunk: string) => {
        stdout += chunk;
      });
      child.stderr?.on("data", (chunk: string) => {
        stderr += chunk;
      });
      child.once("error", reject);
      child.once("close", (code) => resolve({ code, stdout, stderr }));
    });

    if (output.code !== 0) {
      throw new Error(
        `MCP output isolation subprocess failed: ${output.stderr || output.stdout}`,
      );
    }
    expect(output.stdout).not.toContain("MCP_STDOUT_SENTINEL");
    expect(output.stderr).not.toContain("MCP_STDERR_SENTINEL");
  });

  it("connects to a local Streamable HTTP server", async () => {
    const server = createServer((request, response) => {
      if (request.method === "GET") {
        response.statusCode = 405;
        response.end();
        return;
      }

      let body = "";
      request.setEncoding("utf8");
      request.on("data", (chunk: string) => {
        body += chunk;
      });
      request.on("end", () => {
        const message = JSON.parse(body) as {
          id?: string | number;
          method: string;
          params?: { protocolVersion?: string };
        };
        if (message.id === undefined) {
          response.statusCode = 202;
          response.end();
          return;
        }

        const result =
          message.method === "server/discover"
            ? {
                supportedVersions: ["2026-07-28"],
                capabilities: { tools: {} },
              }
            : message.method === "initialize"
              ? {
                protocolVersion: message.params?.protocolVersion,
                capabilities: { tools: {} },
                serverInfo: { name: "test-http-server", version: "1.0.0" },
              }
              : message.method === "tools/list"
                ? {
                  tools: [
                    {
                      name: "search",
                      description: "Search the test data",
                      inputSchema: { type: "object", properties: {} },
                    },
                  ],
                  }
                : undefined;

        response.setHeader("content-type", "application/json");
        response.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: message.id,
            result,
          }),
        );
      });
    });

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    try {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("HTTP test server did not bind to a TCP port.");
      }
      const tools = await connectMcpServer("http-test", {
        type: "http",
        url: `http://127.0.0.1:${address.port}/mcp`,
        enabled: true,
        tools: ["*"],
      });
      expect(tools).toEqual(["mcp_http_test_search"]);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it("discovers, approves, calls, and closes a local server tool", async () => {
    const tracker = new ActionTracker();
    const gate = new ToolApprovalGate(tracker);
    const config: McpConfig = {
      mcpServers: {
        local: {
          type: "local",
          command: process.execPath,
          args: ["-e", localServer.replace(/\r?\n/g, " ")],
          enabled: true,
          tools: ["*"],
        },
      },
    };
    const approvedArguments: Array<Record<string, unknown> | undefined> = [];
    const requestApproval: ToolApprovalHandler = async (input) => {
      approvedArguments.push(input.mcpArguments);
      const request = gate.request({ ...input, onChange: () => {} });
      const pending = gate.getPending()[0]!;
      gate.decide(pending.id, true);
      return request;
    };

    const connection = await connectMcpTools(
      requestApproval,
      tracker,
      undefined,
      config,
    );

    try {
      const echo = connection.tools["mcp_local_echo"];
      expect(echo).toBeDefined();
      if (!echo?.execute) throw new Error("MCP tool execute function is missing");
      const result = await echo.execute(
        { value: "stdio-connected" },
        { toolCallId: "mcp-test-call", messages: [], context: {} },
      );
      expect(result).toContain("stdio-connected");
      const noArgs = connection.tools["mcp_local_no_args"];
      expect(noArgs).toBeDefined();
      if (!noArgs?.execute) {
        throw new Error("No-argument MCP tool execute function is missing");
      }
      const noArgsResult = await noArgs.execute(
        undefined,
        { toolCallId: "mcp-no-args-call", messages: [], context: {} },
      );
      expect(noArgsResult).toContain("no-args");
      expect(approvedArguments).toEqual([{ value: "stdio-connected" }, {}]);
      expect(tracker.getActions()[0]?.type).toBe("mcp_tool");
      expect(tracker.getActions()[0]?.status).toBe("executed");
    } finally {
      await connection.close();
    }
  });
});
