import { createContext, useContext, useState, useCallback } from "react";
import type { ReactNode } from "react";
import { readConfig, writeConfig, type ThemeColors } from "@/lib/config";

export const THEMES = {
  monochrome: {
    primary: "#d4d4d8",
    secondary: "#a1a1aa",
    success: "#00ff00",
    error: "#ff0000",
    background: "#000000",
    surface: "#171719",
    markdownText: "#e4e4e7",
    markdownHeading: "#f4f4f5",
    markdownLink: "#a5b4fc",
    markdownCode: "#86efac",
    markdownQuote: "#8b8b92",
    markdownEmphasis: "#facc15",
    markdownStrong: "#ffffff",
    markdownList: "#7dd3fc",
    text: "#e4e4e7",
    textMuted: "#8b8b92",
    warning: "#ffff00",
    info: "#0088ff",
    selectedText: "#000000",
    codeText: "#e4e4e7",
    codeComment: "#8b8b92",
    codePunctuation: "#a1a1aa",
    codeKeyword: "#f472b6",
    codeOperator: "#c084fc",
    codeString: "#86efac",
    codeEscape: "#facc15",
    codeNumber: "#7dd3fc",
    codeConstant: "#f0c674",
    codeFunction: "#c4b5fd",
    codeConstructor: "#fdba74",
    codeVariable: "#e4e4e7",
    codeParameter: "#d4d4d8",
    codeProperty: "#a5b4fc",
    codeType: "#fdba74",
    codeTag: "#86efac",
    codeAttribute: "#7dd3fc",
    codeLabel: "#f0c674",
  },
  neon: {
    primary: "#39ff14",
    secondary: "#4da3ff",
    success: "#00ff00",
    error: "#ff0000",
    background: "#000000",
    surface: "#1a1a1a",
    markdownText: "#ffffff",
    markdownHeading: "#00ff00",
    markdownLink: "#22d3ee",
    markdownCode: "#7dd3fc",
    markdownQuote: "#8b949e",
    markdownEmphasis: "#f0c674",
    markdownStrong: "#ffffff",
    markdownList: "#c084fc",
    text: "#ffffff",
    textMuted: "#8b949e",
    warning: "#ffff00",
    info: "#0088ff",
    selectedText: "#000000",
    codeText: "#ffffff",
    codeComment: "#8b949e",
    codePunctuation: "#a1a1aa",
    codeKeyword: "#ff5f87",
    codeOperator: "#c084fc",
    codeString: "#7dd3fc",
    codeEscape: "#f0c674",
    codeNumber: "#79c0ff",
    codeConstant: "#f0c674",
    codeFunction: "#d2a8ff",
    codeConstructor: "#ffad66",
    codeVariable: "#ffffff",
    codeParameter: "#ffad66",
    codeProperty: "#79c0ff",
    codeType: "#ffad66",
    codeTag: "#7ee787",
    codeAttribute: "#79c0ff",
    codeLabel: "#f0c674",
  },
  ocean: {
    primary: "#67e8f9",
    secondary: "#38bdf8",
    success: "#34d399",
    error: "#fb7185",
    background: "#07111f",
    surface: "#10243a",
    markdownText: "#e0f2fe",
    markdownHeading: "#67e8f9",
    markdownLink: "#38bdf8",
    markdownCode: "#34d399",
    markdownQuote: "#94a3b8",
    markdownEmphasis: "#fef08a",
    markdownStrong: "#f8fafc",
    markdownList: "#67e8f9",
    text: "#e0f2fe",
    textMuted: "#94a3b8",
    warning: "#fef08a",
    info: "#38bdf8",
    selectedText: "#07111f",
    codeText: "#e0f2fe",
    codeComment: "#94a3b8",
    codePunctuation: "#7c9ab7",
    codeKeyword: "#fda4af",
    codeOperator: "#c4b5fd",
    codeString: "#34d399",
    codeEscape: "#fef08a",
    codeNumber: "#7dd3fc",
    codeConstant: "#fef08a",
    codeFunction: "#c4b5fd",
    codeConstructor: "#fbbf24",
    codeVariable: "#e0f2fe",
    codeParameter: "#fda4af",
    codeProperty: "#38bdf8",
    codeType: "#fbbf24",
    codeTag: "#67e8f9",
    codeAttribute: "#38bdf8",
    codeLabel: "#fef08a",
  },
  forest: {
    primary: "#bef264",
    secondary: "#4ade80",
    success: "#86efac",
    error: "#fb7185",
    background: "#0b1712",
    surface: "#173225",
    markdownText: "#ecfccb",
    markdownHeading: "#bef264",
    markdownLink: "#4ade80",
    markdownCode: "#86efac",
    markdownQuote: "#a3a3a3",
    markdownEmphasis: "#fde047",
    markdownStrong: "#f7fee7",
    markdownList: "#bef264",
    text: "#ecfccb",
    textMuted: "#a3a3a3",
    warning: "#fde047",
    info: "#4ade80",
    selectedText: "#0b1712",
    codeText: "#ecfccb",
    codeComment: "#a3a3a3",
    codePunctuation: "#a3a3a3",
    codeKeyword: "#fda4af",
    codeOperator: "#c4b5fd",
    codeString: "#86efac",
    codeEscape: "#fde047",
    codeNumber: "#7dd3fc",
    codeConstant: "#fde047",
    codeFunction: "#d8b4fe",
    codeConstructor: "#fdba74",
    codeVariable: "#ecfccb",
    codeParameter: "#fda4af",
    codeProperty: "#4ade80",
    codeType: "#fdba74",
    codeTag: "#bef264",
    codeAttribute: "#7dd3fc",
    codeLabel: "#fde047",
  },
  sunset: {
    primary: "#fdba74",
    secondary: "#fb7185",
    success: "#00ff00",
    error: "#ff0000",
    background: "#1f1210",
    surface: "#38201c",
    markdownText: "#fff7ed",
    markdownHeading: "#fdba74",
    markdownLink: "#fb7185",
    markdownCode: "#facc15",
    markdownQuote: "#d6d3d1",
    markdownEmphasis: "#fcd34d",
    markdownStrong: "#ffedd5",
    markdownList: "#fdba74",
    text: "#fff7ed",
    textMuted: "#d6d3d1",
    warning: "#ffff00",
    info: "#0088ff",
    selectedText: "#1f1210",
    codeText: "#fff7ed",
    codeComment: "#d6d3d1",
    codePunctuation: "#d6d3d1",
    codeKeyword: "#fb7185",
    codeOperator: "#c084fc",
    codeString: "#facc15",
    codeEscape: "#67e8f9",
    codeNumber: "#67e8f9",
    codeConstant: "#fcd34d",
    codeFunction: "#c4b5fd",
    codeConstructor: "#fdba74",
    codeVariable: "#fff7ed",
    codeParameter: "#fb7185",
    codeProperty: "#fb7185",
    codeType: "#fdba74",
    codeTag: "#fdba74",
    codeAttribute: "#67e8f9",
    codeLabel: "#fcd34d",
  },
} satisfies Record<string, ThemeColors>;

export type ThemeName = keyof typeof THEMES;

export const THEME_LABELS: Record<ThemeName, string> = {
  monochrome: "Monochrome",
  neon: "Neon",
  ocean: "Ocean",
  forest: "Forest",
  sunset: "Sunset",
};

export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];
export const DEFAULT_THEME_NAME: ThemeName = "neon";

const DEFAULT_COLORS: ThemeColors = THEMES[DEFAULT_THEME_NAME];

function getThemeName(colors: ThemeColors | undefined): ThemeName | "custom" {
  if (!colors) return DEFAULT_THEME_NAME;

  const entry = Object.entries(THEMES).find(([, themeColors]) =>
    Object.entries(colors).every(
      ([key, value]) => themeColors[key as keyof ThemeColors] === value,
    ),
  );
  return (entry?.[0] as ThemeName | undefined) ?? "custom";
}

interface ThemeContextType {
  colors: ThemeColors;
  themeName: ThemeName | "custom";
  savedThemeName: ThemeName | "custom";
  setColors: (colors: ThemeColors) => void;
  setTheme: (themeName: ThemeName) => void;
  previewTheme: (themeName: ThemeName) => void;
  restoreTheme: (
    colors: ThemeColors,
    themeName: ThemeName | "custom",
  ) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
};

export function ThemeProvider({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  const [initialTheme] = useState(() => {
    const savedColors = readConfig().theme;
    return {
      colors: savedColors ?? DEFAULT_COLORS,
      themeName: getThemeName(savedColors),
    };
  });
  const [colors, setColorsState] = useState<ThemeColors>(
    () => initialTheme.colors,
  );
  const [themeName, setThemeName] = useState<ThemeName | "custom">(
    initialTheme.themeName,
  );
  const [savedThemeName, setSavedThemeName] = useState<ThemeName | "custom">(
    initialTheme.themeName,
  );

  const setColors = useCallback((newColors: ThemeColors) => {
    setColorsState(newColors);
    setThemeName("custom");
    setSavedThemeName("custom");
    const config = readConfig();
    config.theme = newColors;
    writeConfig(config);
  }, []);

  const setTheme = useCallback((newThemeName: ThemeName) => {
    const newColors = THEMES[newThemeName];
    setColorsState(newColors);
    setThemeName(newThemeName);
    setSavedThemeName(newThemeName);
    const config = readConfig();
    config.theme = newColors;
    writeConfig(config);
  }, []);

  const previewTheme = useCallback((newThemeName: ThemeName) => {
    setColorsState(THEMES[newThemeName]);
    setThemeName(newThemeName);
  }, []);

  const restoreTheme = useCallback(
    (previousColors: ThemeColors, previousThemeName: ThemeName | "custom") => {
      setColorsState(previousColors);
      setThemeName(previousThemeName);
    },
    [],
  );

  return (
    <ThemeContext.Provider
      value={{
        colors,
        themeName,
        savedThemeName,
        setColors,
        setTheme,
        previewTheme,
        restoreTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
