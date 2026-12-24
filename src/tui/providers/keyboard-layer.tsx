import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useMemo,
  useEffect,
} from "react";
import { CliRenderEvents } from "@opentui/core";
import { useKeyboard, useRenderer } from "@opentui/react";
import { useToast } from "./toast";

type Responder = () => boolean;

type KeyboardLayerContextValue = {
  push: (id: string, responder?: Responder) => void;
  pop: (id: string) => void;
  isTopLayer: (id: string) => boolean;
  setResponder: (id: string, responder: Responder | null) => void;
  selectionHint: string | null;
};

const KeyboardLayerContext = createContext<KeyboardLayerContextValue | null>(
  null,
);

export function KeyboardLayerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [stack, setStack] = useState<string[]>(["base"]);
  const stackRef = useRef(stack);
  stackRef.current = stack;

  const responders = useRef<Map<string, Responder>>(new Map());
  const renderer = useRenderer();
  const [selectionHint, setSelectionHint] = useState<string | null>(null);
  const selectedTextRef = useRef<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    const updateSelection = () => {
      const selectedText = renderer.getSelection()?.getSelectedText() ?? "";
      selectedTextRef.current = selectedText.length > 0 ? selectedText : null;
      setSelectionHint(
        selectedTextRef.current ? "Press C to copy selected text" : null,
      );
    };

    renderer.on(CliRenderEvents.SELECTION, updateSelection);
    updateSelection();
    return () => {
      renderer.off(CliRenderEvents.SELECTION, updateSelection);
    };
  }, [renderer]);

  const push = useCallback((id: string, responder?: Responder) => {
    if (responder) {
      responders.current.set(id, responder);
    }

    setStack((prev) => {
      if (prev.includes(id)) {
        return prev;
      }
      return [...prev, id];
    });
  }, []);

  const pop = useCallback((id: string) => {
    responders.current.delete(id);
    setStack((prev) => prev.filter((layer) => layer !== id));
  }, []);

  const isTopLayer = useCallback(
    (id: string) => {
      return stack.length === 0 || stack[stack.length - 1] === id;
    },
    [stack],
  );

  const setResponder = useCallback(
    (id: string, responder: Responder | null) => {
      if (responder) {
        responders.current.set(id, responder);
      } else {
        responders.current.delete(id);
      }
    },
    [],
  );

  useKeyboard((key) => {
    const isBaseLayer = stackRef.current[stackRef.current.length - 1] === "base";
    if (
      isBaseLayer &&
      !key.ctrl &&
      !key.meta &&
      !key.option &&
      key.name.toLowerCase() === "c" &&
      selectedTextRef.current
    ) {
      key.preventDefault();
      try {
        const copied = renderer.copyToClipboardOSC52(selectedTextRef.current);
        toast.show({message: copied ? "Copied selected text to clipboard" : "Clipboard copy isn't available in this terminal", variant: copied ? "success" : "error"});
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        toast.show({message: `Clipboard copy failed: ${message}`, variant: "error"});
      }
      return;
    }

    if (!key.ctrl || key.name !== "c") return;

    const currentStack = stackRef.current;
    for (let i = currentStack.length - 1; i >= 0; i--) {
      const layerId = currentStack[i]!;
      const responder = responders.current.get(layerId);
      if (responder && responder()) {
        return;
      }
    }
    renderer.destroy();
  });

  const value = useMemo(
    () => ({
      push,
      pop,
      isTopLayer,
      setResponder,
      selectionHint,
    }),
    [push, pop, isTopLayer, setResponder, selectionHint],
  );

  return (
    <KeyboardLayerContext.Provider value={value}>
      {children}
    </KeyboardLayerContext.Provider>
  );
}

export function useKeyboardLayer(): KeyboardLayerContextValue {
  const context = useContext(KeyboardLayerContext);
  if (!context) {
    throw new Error(
      "useKeyboardLayer must be used within a KeyboardLayerProvider",
    );
  }
  return context;
}
