import { pathToFiletype, TextAttributes } from "@opentui/core";
import { useSyntaxStyle } from "./syntax-style";

type Props = {
  type:
    | "create_file"
    | "modify_file"
    | "delete_file"
    | "create_folder"
    | "read_file";
  path: string;
  patch?: string;
  isDiff?: boolean;
  code?: string;
};

const SUPPORTED_FILETYPES = new Set([
  "javascript",
  "javascriptreact",
  "typescript",
  "typescriptreact",
  "markdown",
  "zig",
]);

export function filetypeFor(path: string): string | undefined {
  const filetype = pathToFiletype(path);
  return filetype && SUPPORTED_FILETYPES.has(filetype) ? filetype : undefined;
}

export function CodeOutput({ type, path, patch, isDiff = true, code }: Props) {
  const syntaxStyle = useSyntaxStyle();

  if (type === "create_folder") {
    return (
      <box paddingLeft={1}>
        <text attributes={TextAttributes.DIM}>Created folder: {path}</text>
      </box>
    );
  }

  if (isDiff && patch) {
    return (
      <box width="100%">
        <diff
          diff={patch ?? ""}
          filetype={filetypeFor(path)}
          syntaxStyle={syntaxStyle}
          wrapMode="word"
          showLineNumbers
          view="unified"
          width="100%"
        />
      </box>
    );
  } else if (code) {
    return (
      <box width="100%">
        <code
          content={code}
          filetype={filetypeFor(path)}
          syntaxStyle={syntaxStyle}
          wrapMode="word"
          width="100%"
        />
      </box>
    );
  } else {
    return (
      <box>
        <text attributes={TextAttributes.DIM}>
          No output available for: {path}
        </text>
      </box>
    );
  }
}
