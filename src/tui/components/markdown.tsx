import { useTheme } from "../providers/theme";
import { useSyntaxStyle } from "./syntax-style";

type MarkdownProps = {
  content: string;
  streaming?: boolean;
};

export function Markdown({ content, streaming = false }: MarkdownProps) {
  const syntaxStyle = useSyntaxStyle();
  const { colors } = useTheme();

  return (
    <markdown
      content={content}
      syntaxStyle={syntaxStyle}
      fg={colors.markdownText ?? colors.primary}
      conceal
      streaming={streaming}
      width="100%"
    />
  );
}
