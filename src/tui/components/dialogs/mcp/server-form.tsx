import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { TextAttributes } from "@opentui/core";
import type {
  InputRenderable,
  ScrollBoxRenderable,
  TabSelectOption,
  TabSelectRenderable,
} from "@opentui/core";
import { useKeyboard } from "@opentui/react";
import type { McpServerConfig } from "@/lib/mcp-config";
import { useKeyboardLayer } from "@/tui/providers/keyboard-layer";
import { useTerminalDimensionsContext } from "@/tui/providers/terminal-dimensions";
import { useTheme } from "@/tui/providers/theme";
import { parseStringArray, parseStringRecord } from "./server-form-utils";

type Props = {
  initial: [string, McpServerConfig] | null;
  onCancel: () => void;
  onSave: (name: string, server: McpServerConfig, originalName?: string) => void;
  onError: (message: string) => void;
};

const MCP_TRANSPORT_OPTIONS: TabSelectOption[] = [
  { name: "Local stdio", description: "Start a local process", value: "local" },
  { name: "HTTP", description: "Connect to a remote server", value: "http" },
];

export function McpServerForm({
  initial,
  onCancel,
  onSave,
  onError,
}: Props) {
  const { colors } = useTheme();
  const { isTopLayer } = useKeyboardLayer();
  const dimensions = useTerminalDimensionsContext();
  const nameRef = useRef<InputRenderable>(null);
  const commandRef = useRef<InputRenderable>(null);
  const urlRef = useRef<InputRenderable>(null);
  const argsRef = useRef<InputRenderable>(null);
  const cwdRef = useRef<InputRenderable>(null);
  const envRef = useRef<InputRenderable>(null);
  const headersRef = useRef<InputRenderable>(null);
  const toolsRef = useRef<InputRenderable>(null);
  const scrollRef = useRef<ScrollBoxRenderable>(null);
  const transportRef = useRef<TabSelectRenderable>(null);
  const [type, setType] = useState<McpServerConfig["type"]>(
    initial?.[1].type ?? "local",
  );
  const [focusIndex, setFocusIndex] = useState(0);
  const server = initial?.[1];
  const draft = useRef({
    command: server?.type === "local" ? server.command : "",
    args: server?.type === "local" ? JSON.stringify(server.args ?? []) : "[]",
    cwd: server?.type === "local" ? server.cwd ?? "" : "",
    env: server?.type === "local" ? JSON.stringify(server.env ?? {}) : "{}",
    url: server?.type === "http" ? server.url : "",
    headers:
      server?.type === "http" ? JSON.stringify(server.headers ?? {}) : "{}",
  });

  useEffect(() => {
    if (!nameRef.current) return;
    nameRef.current.value = initial?.[0] ?? "";
    if (toolsRef.current) {
      toolsRef.current.value = server?.tools.join(", ") ?? "*";
    }
  }, [initial, server]);

  const focusTargets: Array<RefObject<InputRenderable | null> | null> =
    type === "local"
      ? [nameRef, null, commandRef, argsRef, cwdRef, envRef, toolsRef]
      : [nameRef, null, urlRef, headersRef, toolsRef];

  const focusControl = useCallback(
    (index: number) => {
      setFocusIndex(index);
      if (index === 1) {
        transportRef.current?.focus();
        if (transportRef.current) {
          scrollRef.current?.scrollChildIntoView(transportRef.current.id);
        }
        return;
      }
      const target = focusTargets[index];
      target?.current?.focus();
      if (target?.current) {
        scrollRef.current?.scrollChildIntoView(target.current.id);
      }
    },
    [focusTargets],
  );

  const blurInputForScroll = useCallback(() => {
    if (focusIndex < 0 || focusIndex === 1) return;
    focusTargets[focusIndex]?.current?.blur();
    setFocusIndex(-1);
  }, [focusIndex, focusTargets]);

  useEffect(() => {
    if (focusIndex === 1) {
      transportRef.current?.focus();
      if (transportRef.current) {
        scrollRef.current?.scrollChildIntoView(transportRef.current.id);
      }
      return;
    }
    const target = focusTargets[focusIndex]?.current;
    target?.focus();
    if (target) scrollRef.current?.scrollChildIntoView(target.id);
  }, [focusIndex, type]);

  useEffect(() => {
    transportRef.current?.setSelectedIndex(type === "local" ? 0 : 1);
  }, [type]);

  useEffect(() => {
    if (type === "local") {
      if (commandRef.current) commandRef.current.value = draft.current.command;
      if (argsRef.current) argsRef.current.value = draft.current.args;
      if (cwdRef.current) cwdRef.current.value = draft.current.cwd;
      if (envRef.current) envRef.current.value = draft.current.env;
    } else {
      if (urlRef.current) urlRef.current.value = draft.current.url;
      if (headersRef.current) headersRef.current.value = draft.current.headers;
    }
  }, [type]);

  const changeType = useCallback(
    (nextType: McpServerConfig["type"]) => {
      if (nextType === type) return;
      if (type === "local") {
        draft.current.command = commandRef.current?.value ?? "";
        draft.current.args = argsRef.current?.value ?? "[]";
        draft.current.cwd = cwdRef.current?.value ?? "";
        draft.current.env = envRef.current?.value ?? "{}";
      } else {
        draft.current.url = urlRef.current?.value ?? "";
        draft.current.headers = headersRef.current?.value ?? "{}";
      }
      setType(nextType);
    },
    [type],
  );

  const save = useCallback(() => {
    try {
      const name = (nameRef.current?.value ?? "").trim();
      if (!name) throw new Error("Enter a server name.");
      const tools = (toolsRef.current?.value ?? "*")
        .split(",")
        .map((tool) => tool.trim())
        .filter(Boolean);
      const common = {
        enabled: server?.enabled ?? true,
        tools: tools.length > 0 ? tools : ["*"],
      };

      let nextServer: McpServerConfig;
      if (type === "local") {
        const command = (commandRef.current?.value ?? "").trim();
        if (!command) throw new Error("Enter a command for the local server.");
        const args = parseStringArray(
          argsRef.current?.value ?? "[]",
          "Arguments",
        );
        const env = parseStringRecord(
          envRef.current?.value ?? "{}",
          "Environment",
        );
        nextServer = {
          type: "local",
          command,
          ...(args.length > 0 ? { args } : {}),
          ...((cwdRef.current?.value ?? "").trim()
            ? { cwd: cwdRef.current?.value.trim() }
            : {}),
          ...(Object.keys(env).length > 0 ? { env } : {}),
          ...common,
        };
      } else {
        const url = (urlRef.current?.value ?? "").trim();
        if (!url) throw new Error("Enter a URL for the HTTP server.");
        const headers = parseStringRecord(
          headersRef.current?.value ?? "{}",
          "Headers",
        );
        nextServer = {
          type: "http",
          url,
          ...(Object.keys(headers).length > 0 ? { headers } : {}),
          ...common,
        };
      }

      onSave(name, nextServer, initial?.[0]);
    } catch (saveError: unknown) {
      const message =
        saveError instanceof Error ? saveError.message : String(saveError);
      onError(message);
    }
  }, [initial, onError, onSave, server, type]);

  useKeyboard((key) => {
    if (!isTopLayer("dialog")) return;
    if (isAltB(key)) {
      key.preventDefault();
      onCancel();
      return;
    }
    if (key.name === "tab") {
      key.preventDefault();
      const direction = key.shift ? -1 : 1;
      const nextIndex =
        focusIndex < 0
          ? direction > 0
            ? 0
            : focusTargets.length - 1
          : (focusIndex + direction + focusTargets.length) %
            focusTargets.length;
      focusControl(nextIndex);
      return;
    }
    if (key.ctrl && key.name.toLowerCase() === "s") {
      key.preventDefault();
      save();
    } else if (key.name === "escape") {
      key.preventDefault();
      onCancel();
    }
  });

  return (
    <box flexDirection="column" gap={1}>
      <box flexDirection="row" justifyContent="space-between" flexWrap="wrap">
        <text attributes={TextAttributes.BOLD} fg={colors.primary}>
          {initial ? `EDIT MCP · ${initial[0]}` : "ADD MCP SERVER"}
        </text>
        <text fg={colors.secondary}>Connection settings</text>
      </box>
      <scrollbox
        ref={scrollRef}
        onMouseScroll={blurInputForScroll}
        maxHeight={Math.max(1, dimensions.height - 14)}
        paddingRight={1}
      >
        <box flexDirection="column" gap={1}>
          <FormField
            label="Server name"
            focused={focusIndex === 0}
            colors={colors}
          >
            <input
              ref={nameRef}
              focused={focusIndex === 0}
              onMouseDown={() => setFocusIndex(0)}
              onSubmit={save}
              placeholder="my-server"
              maxLength={128}
              {...inputColors(colors)}
            />
          </FormField>
          <box flexDirection="column" gap={1}>
            <text attributes={TextAttributes.BOLD} fg={colors.secondary}>
              CONNECTION TYPE
            </text>
            <tab-select
              ref={transportRef}
              focused={focusIndex === 1}
              options={MCP_TRANSPORT_OPTIONS}
              tabWidth={20}
              showDescription={false}
              showUnderline={false}
              showScrollArrows={false}
              textColor={colors.textMuted ?? colors.secondary}
              focusedBackgroundColor="transparent"
              focusedTextColor={colors.text ?? colors.primary}
              selectedBackgroundColor={colors.primary}
              selectedTextColor={colors.selectedText ?? colors.background}
              onMouseDown={(event) => {
                setFocusIndex(1);
                const index = Math.floor(
                  (event.x - (transportRef.current?.screenX ?? event.x)) / 20,
                );
                const option = MCP_TRANSPORT_OPTIONS[index];
                if (option?.value === "local" || option?.value === "http") {
                  transportRef.current?.setSelectedIndex(index);
                  changeType(option.value);
                }
              }}
              onChange={(_, option) => {
                if (option?.value === "local" || option?.value === "http") {
                  changeType(option.value);
                }
              }}
              onSelect={(_, option) => {
                if (option?.value === "local" || option?.value === "http") {
                  changeType(option.value);
                }
              }}
            />
            <text fg={colors.textMuted ?? colors.secondary}>
              ←/→ choose · Enter confirm · Tab to continue
            </text>
          </box>
          {type === "local" ? (
            <>
              <FormField
                label="Command"
                focused={focusIndex === 2}
                colors={colors}
              >
                <input
                  ref={commandRef}
                  focused={focusIndex === 2}
                  onMouseDown={() => setFocusIndex(2)}
                  onSubmit={save}
                  placeholder="npx"
                  {...inputColors(colors)}
                />
              </FormField>
              <FormField
                label="Arguments · JSON string array"
                focused={focusIndex === 3}
                colors={colors}
              >
                <input
                  ref={argsRef}
                  focused={focusIndex === 3}
                  onMouseDown={() => setFocusIndex(3)}
                  onSubmit={save}
                  placeholder='["-y", "some-mcp-package"]'
                  {...inputColors(colors)}
                />
              </FormField>
              <FormField
                label="Working directory · optional"
                focused={focusIndex === 4}
                colors={colors}
              >
                <input
                  ref={cwdRef}
                  focused={focusIndex === 4}
                  onMouseDown={() => setFocusIndex(4)}
                  onSubmit={save}
                  placeholder="D:\\workspace"
                  {...inputColors(colors)}
                />
              </FormField>
              <FormField
                label="Environment · JSON object, optional"
                focused={focusIndex === 5}
                colors={colors}
              >
                <input
                  ref={envRef}
                  focused={focusIndex === 5}
                  onMouseDown={() => setFocusIndex(5)}
                  onSubmit={save}
                  placeholder='{"TOKEN":"${MCP_TOKEN}"}'
                  {...inputColors(colors)}
                />
              </FormField>
            </>
          ) : (
            <>
              <FormField
                label="Server URL"
                focused={focusIndex === 2}
                colors={colors}
              >
                <input
                  ref={urlRef}
                  focused={focusIndex === 2}
                  onMouseDown={() => setFocusIndex(2)}
                  onSubmit={save}
                  placeholder="https://example.com/mcp"
                  {...inputColors(colors)}
                />
              </FormField>
              <FormField
                label="Headers · JSON object, optional"
                focused={focusIndex === 3}
                colors={colors}
              >
                <input
                  ref={headersRef}
                  focused={focusIndex === 3}
                  onMouseDown={() => setFocusIndex(3)}
                  onSubmit={save}
                  placeholder='{"Authorization":"Bearer ${TOKEN}"}'
                  {...inputColors(colors)}
                />
              </FormField>
            </>
          )}
          <FormField
            label="Tools · comma-separated, * for all"
            focused={focusIndex === focusTargets.length - 1}
            colors={colors}
          >
            <input
              ref={toolsRef}
              focused={focusIndex === focusTargets.length - 1}
              onMouseDown={() => setFocusIndex(focusTargets.length - 1)}
              placeholder="*"
              onSubmit={save}
              maxLength={1024}
              {...inputColors(colors)}
            />
          </FormField>
        </box>
      </scrollbox>
      <box flexDirection="row" justifyContent="space-between" flexWrap="wrap">
        <box flexDirection="row" gap={2}>
          <text fg={colors.success} onMouseDown={save}>
            Enter / Ctrl+S · Save
          </text>
          <text fg={colors.textMuted ?? colors.secondary} onMouseDown={onCancel}>
            Alt+B · Back
          </text>
        </box>
        <text fg={colors.textMuted ?? colors.secondary}>
          Tab / Shift+Tab · Move between fields · Esc closes dialog
        </text>
      </box>
    </box>
  );
}

function isAltB(key: {
  name: string;
  meta?: boolean;
  option?: boolean;
  alt?: boolean;
}): boolean {
  return (
    key.name.toLowerCase() === "b" &&
    Boolean(key.meta || key.option || key.alt)
  );
}

function inputColors(colors: ReturnType<typeof useTheme>["colors"]) {
  return {
    backgroundColor: colors.surface,
    textColor: colors.text ?? colors.primary,
    focusedBackgroundColor: colors.surface,
    focusedTextColor: colors.text ?? colors.primary,
    placeholderColor: colors.textMuted ?? colors.secondary,
  };
}

function FormField({
  label,
  focused,
  colors,
  children,
}: {
  label: string;
  focused: boolean;
  colors: ReturnType<typeof useTheme>["colors"];
  children: ReactNode;
}) {
  return (
    <box flexDirection="column" gap={1}>
      <text attributes={TextAttributes.BOLD} fg={colors.secondary}>
        {label}
      </text>
      <box
        backgroundColor={colors.surface}
        border={["left"]}
        borderStyle="heavy"
        borderColor={focused ? colors.primary : colors.surface}
        paddingX={1}
        paddingY={1}
      >
        {children}
      </box>
    </box>
  );
}
