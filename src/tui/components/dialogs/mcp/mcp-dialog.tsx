import { useCallback, useEffect, useState } from "react";
import { TextAttributes } from "@opentui/core";
import { useKeyboard } from "@opentui/react";
import { connectMcpServer } from "@/ai/mcp";
import { useToast } from "@/tui/providers/toast";
import {
  getMcpConfigPath,
  openMcpConfigFile,
  readMcpConfig,
  removeMcpServer,
  setMcpServerEnabled,
  writeMcpConfig,
  type McpConfig,
  type McpServerConfig,
} from "@/lib/mcp-config";
import { useKeyboardLayer } from "@/tui/providers/keyboard-layer";
import { useTheme } from "@/tui/providers/theme";
import { McpServerForm } from "./server-form";

type ServerEntry = [string, McpServerConfig];
type FormTarget = ServerEntry | null;

export function McpDialogContent() {
  const { colors } = useTheme();
  const toast = useToast();
  const { isTopLayer } = useKeyboardLayer();
  const [config, setConfig] = useState<McpConfig | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  const [adding, setAdding] = useState(false);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);

  const reload = useCallback(
    (notifySuccess = false) => {
      try {
        setConfig(readMcpConfig());
        if (notifySuccess) {
          toast.show({
            variant: "success",
            message: "MCP configuration reloaded",
          });
        }
      } catch (loadError: unknown) {
        setConfig(null);
        toast.show({
          variant: "error",
          message:
            loadError instanceof Error ? loadError.message : String(loadError),
        });
      }
    },
    [toast],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  const servers = Object.entries(config?.mcpServers ?? {});
  const selected = servers[selectedIndex];

  const toggleServer = useCallback(
    (server: ServerEntry) => {
      try {
        setMcpServerEnabled(server[0], !server[1].enabled);
        reload();
        toast.show({
          variant: "success",
          message: `${server[0]} ${server[1].enabled ? "disabled" : "enabled"}`,
        });
      } catch (toggleError: unknown) {
        toast.show({
          variant: "error",
          message:
            toggleError instanceof Error
              ? toggleError.message
              : String(toggleError),
        });
      }
    },
    [reload, toast],
  );

  const testServer = useCallback(
    async (server: ServerEntry) => {
      setBusy(true);
      toast.show({
        variant: "info",
        message: `Connecting to ${server[0]}...`,
      });
      try {
        const tools = await connectMcpServer(server[0], server[1]);
        toast.show({
          variant: "success",
          message: `${server[0]} connected; discovered ${tools.length} tool(s): ${tools.join(", ") || "(none)"}`,
          duration: 5000,
        });
      } catch (testError: unknown) {
        toast.show({
          variant: "error",
          message:
            testError instanceof Error ? testError.message : String(testError),
        });
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const saveServer = useCallback(
    (name: string, server: McpServerConfig, originalName?: string) => {
      const currentConfig = readMcpConfig();
      if (
        Object.prototype.hasOwnProperty.call(currentConfig.mcpServers, name) &&
        name !== originalName
      ) {
        throw new Error(`An MCP server named "${name}" already exists.`);
      }
      const mcpServers = Object.fromEntries([
        ...Object.entries(currentConfig.mcpServers).filter(
          ([existingName]) =>
            existingName !== originalName && existingName !== name,
        ),
        [name, server],
      ]);
      writeMcpConfig({ mcpServers });
      setConfig({ mcpServers });
      setSelectedIndex(Object.keys(mcpServers).indexOf(name));
      setAdding(false);
      setFormTarget(null);
      toast.show({ variant: "success", message: `Saved MCP server ${name}` });
    },
    [toast],
  );

  const openRawConfig = useCallback(async () => {
    try {
      await openMcpConfigFile();
      toast.show({
        variant: "info",
        message: `Opened ${getMcpConfigPath()}`,
      });
    } catch (openError: unknown) {
      toast.show({
        variant: "error",
        message:
          openError instanceof Error ? openError.message : String(openError),
      });
    }
  }, [toast]);

  const deleteSelected = useCallback(() => {
    if (!selected) return;
    try {
      removeMcpServer(selected[0]);
      setSelectedIndex((index) =>
        Math.min(index, Math.max(servers.length - 2, 0)),
      );
      setConfirmingRemoval(false);
      reload();
      toast.show({
        variant: "success",
        message: `Removed MCP server ${selected[0]}`,
      });
    } catch (removeError: unknown) {
      toast.show({
        variant: "error",
        message:
          removeError instanceof Error
            ? removeError.message
            : String(removeError),
      });
    }
  }, [reload, selected, servers.length, toast]);

  useKeyboard((key) => {
    if (!isTopLayer("dialog") || busy || adding || formTarget) return;
    if (confirmingRemoval) {
      if (key.name.toLowerCase() === "y" || key.name === "return") {
        key.preventDefault();
        deleteSelected();
      } else if (key.name.toLowerCase() === "n" || key.name === "escape") {
        key.preventDefault();
        setConfirmingRemoval(false);
      }
      return;
    }
    if (key.name === "up") {
      key.preventDefault();
      setSelectedIndex((index) => Math.max(0, index - 1));
    } else if (key.name === "down") {
      key.preventDefault();
      setSelectedIndex((index) =>
        Math.min(Math.max(servers.length - 1, 0), index + 1),
      );
    } else if (key.name === "return" || key.name === "enter") {
      key.preventDefault();
      if (selected) toggleServer(selected);
    } else if (key.name.toLowerCase() === "t") {
      key.preventDefault();
      if (selected) void testServer(selected);
    } else if (key.name.toLowerCase() === "r") {
      key.preventDefault();
      reload(true);
    } else if (key.name.toLowerCase() === "a") {
      key.preventDefault();
      setAdding(true);
    } else if (key.name.toLowerCase() === "e" && selected) {
      key.preventDefault();
      setFormTarget(selected);
    } else if (key.name.toLowerCase() === "d" && selected) {
      key.preventDefault();
      setConfirmingRemoval(true);
    } else if (key.name.toLowerCase() === "o") {
      key.preventDefault();
      void openRawConfig();
    }
  });

  if (adding || formTarget) {
    return (
      <McpServerForm
        initial={formTarget}
        onCancel={() => {
          setAdding(false);
          setFormTarget(null);
        }}
        onSave={saveServer}
        onError={(message) => toast.show({ variant: "error", message })}
      />
    );
  }

  return (
    <box flexDirection="column" gap={1}>
      {servers.length === 0 ? (
        <text attributes={TextAttributes.DIM}>
          No MCP servers configured. Press A to add one or O to open the raw
          config file.
        </text>
      ) : (
        <scrollbox height={Math.min(servers.length, 6)}>
          {servers.map(([name, server], index) => {
            const isSelected = index === selectedIndex;
            return (
              <box
                key={name}
                flexDirection="row"
                justifyContent="space-between"
                paddingX={1}
                backgroundColor={isSelected ? colors.primary : undefined}
                onMouseMove={() => setSelectedIndex(index)}
                onMouseDown={() => toggleServer([name, server])}
              >
                <text
                  fg={
                    isSelected
                      ? (colors.selectedText ?? colors.background)
                      : (colors.text ?? colors.primary)
                  }
                >
                  {name} ({server.type})
                </text>
                <text
                  fg={
                    server.enabled
                      ? colors.success
                      : (colors.textMuted ?? colors.secondary)
                  }
                >
                  {server.enabled ? "enabled" : "disabled"}
                </text>
              </box>
            );
          })}
        </scrollbox>
      )}
      {confirmingRemoval && selected && (
        <box flexDirection="row" gap={1}>
          <text fg={colors.warning ?? colors.secondary}>
            Remove {selected[0]}?
          </text>
          <text onMouseDown={deleteSelected}>
            Y{" "}<span attributes={TextAttributes.DIM}>confirm ·</span>
          </text>
          <text onMouseDown={() => setConfirmingRemoval(false)}>
            N{" "}<span attributes={TextAttributes.DIM}>cancel</span>
          </text>
        </box>
      )}
      <text>
        ↑/↓ <span attributes={TextAttributes.DIM}>select ·</span>{" "}
        ↵ <span attributes={TextAttributes.DIM}>toggle ·</span>{" "}
        a <span attributes={TextAttributes.DIM}>add ·</span>{" "}
        e <span attributes={TextAttributes.DIM}>edit ·</span>{" "}
        d <span attributes={TextAttributes.DIM}>remove ·</span>{" "}
        t <span attributes={TextAttributes.DIM}>test ·</span>{" "}
        o <span attributes={TextAttributes.DIM}>open config ·</span>{" "}
        r <span attributes={TextAttributes.DIM}>reload</span>
      </text>
      {busy && <text attributes={TextAttributes.DIM}>Connecting...</text>}
    </box>
  );
}
