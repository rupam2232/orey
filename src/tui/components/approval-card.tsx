import { TextAttributes } from "@opentui/core";
import type { SelectOption } from "@opentui/core";
import { useKeyboard } from "@opentui/react";
import { useDialog } from "@/tui/providers/dialog";
import { getMcpToolName } from "@/ai/mcp-name";
import type { PendingToolApproval } from "@/ai/tool-approval";
import { useKeyboardLayer } from "@/tui/providers/keyboard-layer";
import { useTheme } from "@/tui/providers/theme";

type Props = {
  approval: PendingToolApproval;
  queuedCount: number;
  onDecision: (approved: boolean) => void;
};

function DecisionTabs({
  focused,
  onDecision,
  isInDialog = false,
}: {
  focused: boolean;
  onDecision: Props["onDecision"];
  isInDialog?: boolean;
}) {
  const { colors } = useTheme();
  const options: SelectOption[] = [
    { name: "Allow once", description: "", value: "allow" },
    { name: "Reject", description: "", value: "reject" },
  ];

  return (
    <box
      flexDirection="row"
      alignItems="center"
      justifyContent="space-between"
      flexWrap="wrap"
      gap={1}
      flexShrink={0}
      width="100%"
    >
      <tab-select
        focused={focused}
        flexGrow={1}
        flexShrink={1}
        minWidth={Math.max(options.length * 15, 30)}
        tabWidth={15}
        options={options}
        showDescription={false}
        showUnderline={false}
        showScrollArrows={false}
        textColor={colors.textMuted}
        focusedBackgroundColor="transparent"
        focusedTextColor={colors.textMuted}
        selectedBackgroundColor={colors.primary}
        selectedTextColor={colors.selectedText}
        onSelect={(_, option) => {
          if (option?.value === "allow") onDecision(true);
          else if (option?.value === "reject") onDecision(false);
        }}
      />
      <box flexDirection="row" alignItems="center" gap={2} flexShrink={0}>
        {!isInDialog && (
          <box flexDirection="row" alignItems="center" gap={1}>
            <text attributes={TextAttributes.BOLD}>ctrl+f</text>
            <text attributes={TextAttributes.DIM}>fullscreen</text>
          </box>
        )}
        <box flexDirection="row" alignItems="center" gap={1}>
          <text attributes={TextAttributes.BOLD}>←/→</text>
          <text attributes={TextAttributes.DIM}>select</text>
        </box>
        <box flexDirection="row" alignItems="center" gap={1}>
          <text attributes={TextAttributes.BOLD}>enter</text>
          <text attributes={TextAttributes.DIM}>confirm</text>
        </box>
      </box>
    </box>
  );
}

function ApprovalDetails({
  approval,
  onDecision,
}: {
  approval: PendingToolApproval;
  onDecision: Props["onDecision"];
}) {
  const isShell = approval.toolName === "execute_shell";
  const isMcp = approval.toolName === "mcp_tool";
  const mcpToolName = getMcpToolName(
    approval.mcpServerName ?? "",
    approval.mcpToolName ?? "",
  );
  const mcpArguments =
    approval.mcpArguments && Object.keys(approval.mcpArguments).length > 0
      ? JSON.stringify(approval.mcpArguments)
      : "";
  const dialog = useDialog();
  const { isTopLayer } = useKeyboardLayer();
  const handleDecision = (approved: boolean) => {
    dialog.close();
    onDecision(approved);
  };

  return (
    <box flexDirection="column" gap={1}>
      {isShell ? (
        <>
          <box flexDirection="row" gap={1} flexWrap="wrap" flexShrink={0}>
            <text attributes={TextAttributes.DIM}>Directory</text>
            <text>{approval.cwd}</text>
          </box>
          <box>
            <text attributes={TextAttributes.DIM}>Command</text>
            <scrollbox maxHeight={8}>
              <text>{approval.command}</text>
            </scrollbox>
          </box>
        </>
      ) : isMcp ? (
        <>
          <box flexDirection="row" gap={1} flexWrap="wrap" flexShrink={0}>
            <text attributes={TextAttributes.DIM}>Tool</text>
            <text>{mcpToolName}</text>
          </box>
          {mcpArguments && (
            <box flexDirection="row" gap={1} flexWrap="wrap" flexShrink={0}>
              <text attributes={TextAttributes.DIM}>Arguments</text>
              <text wrapMode="char">{mcpArguments}</text>
            </box>
          )}
        </>
      ) : (
        <>
          <box flexDirection="row" gap={1} flexWrap="wrap" flexShrink={0}>
            <text attributes={TextAttributes.DIM}>HTTP method</text>
            <text>{approval.method}</text>
          </box>
          <box>
            <text attributes={TextAttributes.DIM}>URL</text>
            <scrollbox maxHeight={8}>
              <text>{approval.url}</text>
            </scrollbox>
          </box>
        </>
      )}
      <DecisionTabs
        focused={isTopLayer("dialog")}
        onDecision={handleDecision}
        isInDialog
      />
    </box>
  );
}

function preview(value: string | undefined, maxLength: number): string {
  if (!value) return "";
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

export function ApprovalCard({ approval, queuedCount, onDecision }: Props) {
  const dialog = useDialog();
  const { isTopLayer } = useKeyboardLayer();
  const { colors } = useTheme();
  const isShell = approval.toolName === "execute_shell";
  const isMcp = approval.toolName === "mcp_tool";
  const mcpToolName = getMcpToolName(
    approval.mcpServerName ?? "",
    approval.mcpToolName ?? "",
  );
  const mcpArguments =
    approval.mcpArguments && Object.keys(approval.mcpArguments).length > 0
      ? JSON.stringify(approval.mcpArguments)
      : "";
  const title = isShell
    ? "Run shell command"
    : isMcp
      ? "Run MCP tool"
      : "Fetch URL";

  const openDetails = () => {
    if (dialog.isOpen) return;
    dialog.open({
      title: isShell
        ? "Review shell command"
        : isMcp
          ? "Review MCP tool call"
          : "Review URL request",
      children: <ApprovalDetails approval={approval} onDecision={onDecision} />,
    });
  };

  useKeyboard((key) => {
    if (!key.ctrl || key.name.toLowerCase() !== "f") {
      return;
    }

    key.preventDefault();
    if (dialog.isOpen) {
      dialog.close();
      return;
    }
    openDetails();
  });

  return (
    <box
      width="100%"
      flexDirection="column"
      backgroundColor={colors.surface}
      paddingX={2}
      paddingY={1}
      border={["left"]}
      borderStyle="heavy"
      borderColor={colors.primary}
      onMouseDown={openDetails}
    >
      <box flexDirection="row" alignItems="center">
        <text fg={colors.warning}>△ </text>
        <text>Permission required</text>
      </box>
      <box flexDirection="column" gap={1} paddingBottom={1}>
        <text attributes={TextAttributes.BOLD} marginX={2}>
          {title}
        </text>
        {isShell ? (
          <>
            <box flexDirection="row" gap={1}>
              <text attributes={TextAttributes.DIM} wrapMode="none">
                - {preview(approval.cwd, 70)}
                {">"}
              </text>
              <text wrapMode="char">{preview(approval.command, 100)}</text>
            </box>
          </>
        ) : isMcp ? (
          <box flexDirection="row" gap={1} flexWrap="wrap">
            <text attributes={TextAttributes.DIM}>{mcpToolName}</text>
            {mcpArguments && <text wrapMode="char">{mcpArguments}</text>}
          </box>
        ) : (
          <>
            <box flexDirection="row" gap={1}>
              <text attributes={TextAttributes.DIM}>{approval.method}</text>
              <text>{preview(approval.url, 100)}</text>
            </box>
          </>
        )}
        {queuedCount > 1 && (
          <text
            attributes={TextAttributes.DIM}
          >{`${queuedCount - 1} more request(s) waiting`}</text>
        )}
      </box>
      <DecisionTabs focused={isTopLayer("base")} onDecision={onDecision} />
    </box>
  );
}
