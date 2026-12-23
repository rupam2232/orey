import { useMemo } from "react";
import { SyntaxStyle } from "@opentui/core";
import { useTheme } from "../providers/theme";

export function useSyntaxStyle() {
  const { colors } = useTheme();

  return useMemo(
    () =>
      SyntaxStyle.fromStyles({
        default: {
          fg: colors.codeText ?? colors.markdownText ?? colors.primary,
        },
        comment: {
          fg: colors.codeComment ?? colors.markdownQuote ?? colors.secondary,
          italic: true,
        },
        "comment.documentation": {
          fg: colors.codeComment ?? colors.markdownQuote ?? colors.secondary,
          italic: true,
        },
        "punctuation": {
          fg: colors.codePunctuation ?? colors.markdownText ?? colors.primary,
        },
        "punctuation.bracket": {
          fg: colors.codePunctuation ?? colors.markdownText ?? colors.primary,
        },
        "punctuation.delimiter": {
          fg: colors.codePunctuation ?? colors.markdownText ?? colors.primary,
        },
        "punctuation.special": {
          fg: colors.codePunctuation ?? colors.markdownText ?? colors.primary,
        },
        "keyword": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
          bold: true,
        },
        "keyword.conditional": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.conditional.ternary": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.coroutine": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.directive": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.exception": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.function": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.import": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.modifier": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.repeat": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.return": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.type": {
          fg: colors.codeKeyword ?? colors.markdownHeading ?? colors.primary,
        },
        "keyword.operator": {
          fg: colors.codeOperator ?? colors.markdownLink ?? colors.secondary,
        },
        "operator": {
          fg: colors.codeOperator ?? colors.markdownLink ?? colors.secondary,
        },
        "string": {
          fg: colors.codeString ?? colors.markdownCode ?? colors.secondary,
        },
        "string.special": {
          fg: colors.codeString ?? colors.markdownCode ?? colors.secondary,
        },
        "string.special.url": {
          fg: colors.codeString ?? colors.markdownCode ?? colors.secondary,
        },
        "string.regexp": {
          fg: colors.codeString ?? colors.markdownCode ?? colors.secondary,
        },
        "string.escape": {
          fg: colors.codeEscape ?? colors.codeString ?? colors.secondary,
        },
        "number": {
          fg: colors.codeNumber ?? colors.markdownEmphasis ?? colors.secondary,
        },
        "number.float": {
          fg: colors.codeNumber ?? colors.markdownEmphasis ?? colors.secondary,
        },
        "boolean": {
          fg: colors.codeConstant ?? colors.markdownEmphasis ?? colors.secondary,
        },
        "constant": {
          fg: colors.codeConstant ?? colors.markdownEmphasis ?? colors.secondary,
        },
        "constant.builtin": {
          fg: colors.codeConstant ?? colors.markdownEmphasis ?? colors.secondary,
        },
        "function": {
          fg: colors.codeFunction ?? colors.markdownLink ?? colors.secondary,
        },
        "function.builtin": {
          fg: colors.codeFunction ?? colors.markdownLink ?? colors.secondary,
        },
        "function.call": {
          fg: colors.codeFunction ?? colors.markdownLink ?? colors.secondary,
        },
        "function.method": {
          fg: colors.codeFunction ?? colors.markdownLink ?? colors.secondary,
        },
        "function.method.call": {
          fg: colors.codeFunction ?? colors.markdownLink ?? colors.secondary,
        },
        "constructor": {
          fg: colors.codeConstructor ?? colors.codeType ?? colors.secondary,
        },
        "variable": {
          fg: colors.codeVariable ?? colors.markdownText ?? colors.primary,
        },
        "variable.builtin": {
          fg: colors.codeVariable ?? colors.markdownText ?? colors.primary,
        },
        "variable.parameter": {
          fg: colors.codeParameter ?? colors.codeVariable ?? colors.primary,
        },
        "variable.member": {
          fg: colors.codeProperty ?? colors.markdownLink ?? colors.secondary,
        },
        "property": {
          fg: colors.codeProperty ?? colors.markdownLink ?? colors.secondary,
        },
        "field": {
          fg: colors.codeProperty ?? colors.markdownLink ?? colors.secondary,
        },
        "type": {
          fg: colors.codeType ?? colors.markdownList ?? colors.secondary,
        },
        "type.builtin": {
          fg: colors.codeType ?? colors.markdownList ?? colors.secondary,
        },
        "module": {
          fg: colors.codeType ?? colors.markdownList ?? colors.secondary,
        },
        "module.builtin": {
          fg: colors.codeType ?? colors.markdownList ?? colors.secondary,
        },
        "tag": { fg: colors.codeTag ?? colors.codeType ?? colors.secondary },
        "attribute": {
          fg: colors.codeAttribute ?? colors.codeProperty ?? colors.secondary,
        },
        "label": {
          fg: colors.codeLabel ?? colors.codeProperty ?? colors.secondary,
        },
        "character": {
          fg: colors.codeString ?? colors.markdownCode ?? colors.secondary,
        },
        "character.special": {
          fg: colors.codeEscape ?? colors.codeString ?? colors.secondary,
        },
        "markup.heading": {
          fg: colors.markdownHeading ?? colors.primary,
          bold: true,
        },
        "markup.strong": {
          fg: colors.markdownStrong ?? colors.primary,
          bold: true,
        },
        "markup.italic": {
          fg: colors.markdownEmphasis ?? colors.secondary,
          italic: true,
        },
        "markup.strikethrough": {
          fg: colors.secondary,
          dim: true,
        },
        "markup.list": { fg: colors.markdownList ?? colors.secondary },
        "markup.quote": {
          fg: colors.markdownQuote ?? colors.secondary,
          italic: true,
        },
        "markup.raw": { fg: colors.markdownCode ?? colors.secondary },
        "markup.link": {
          fg: colors.markdownLink ?? colors.secondary,
          underline: true,
        },
        "markup.link.url": {
          fg: colors.markdownLink ?? colors.secondary,
          underline: true,
        },
        "markup.link.label": {
          fg: colors.markdownLink ?? colors.secondary,
        },
      }),
    [colors],
  );
}
