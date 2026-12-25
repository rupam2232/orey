import { useCallback } from "react";
import { Banner } from "../components/banner";
import { TextArea } from "../components/textarea";
import { useNavigate } from "react-router";
import { usePromptConfig } from "../providers/prompt-config";
import { TextAttributes } from "@opentui/core";
import { useTheme } from "../providers/theme";
import { useKeyboardLayer } from "../providers/keyboard-layer";

declare const OREY_VERSION: string | undefined;
const version = typeof OREY_VERSION === "string" ? OREY_VERSION : "dev";

export const Home = () => {
  const navigate = useNavigate();
  const promptConfig = usePromptConfig();
  const { colors } = useTheme();
  const { selectionHint } = useKeyboardLayer();

  const handleSubmit = useCallback(
    (text: string) => {
      navigate("/sessions/new", {
        state: {
          message: text,
          mode: promptConfig.mode,
          model: promptConfig.model,
          cwd: process.cwd(),
        },
      });
    },
    [navigate, promptConfig],
  );

  return (
    <box
      alignItems="center"
      justifyContent="center"
      height="100%"
      width="100%"
      flexGrow={1}
      gap={2}
      position="relative"
      backgroundColor={colors.background}
    >
      <Banner text="orey" />
      <box width="100%" maxWidth={80}>
        <TextArea onSubmit={handleSubmit} />
        <box flexDirection="row" justifyContent="space-between" alignItems="center" paddingTop={1}>
        <text attributes={TextAttributes.DIM}>
          {selectionHint ?? process.cwd()}
        </text>
          <text>
            tab <span attributes={TextAttributes.DIM}>agents</span>
          </text>
        </box>
      </box>
      <box
        width="100%"
        position="absolute"
        bottom={0.5}
        paddingX={2}
        paddingY={1}
        flexDirection="row"
        justifyContent="flex-end"
        alignItems="center"
      >
        <text attributes={TextAttributes.DIM}>v{version}</text>
      </box>
    </box>
  );
};
