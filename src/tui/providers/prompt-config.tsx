import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { ModeType } from "@/types";
import type {
  LanguageModelLike,
  ProviderId,
} from "@/ai/providers/types";
import { resolveModel } from "@/ai/config";
import { resolveInitialProvider } from "@/ai/providers/selection";
import { MODES as MODESCONST } from "@/constants/modes";
import { getProviderConfig, readConfig } from "@/lib/config";
import { useToast } from "./toast";

type PromptConfigContextValue = {
  mode: ModeType;
  setMode: (mode: ModeType) => void;
  toggleMode: () => void;
  model: string;
  setModel: (model: string) => void;
  providerId: ProviderId | null;
  setProvider: (id: ProviderId) => void;
  keyVersion: number;
  notifyConfigChanged: () => void;
  aiModel: LanguageModelLike | null;
  aiModelError: string | null;
};

const PromptConfigContext = createContext<PromptConfigContextValue | null>(
  null,
);

const MODES = MODESCONST.map((m) => m.id);

const PROVIDER_PRIORITY: ProviderId[] = [
  "openrouter",
  "openai",
  "anthropic",
  "google",
  "xai",
];

function loadInitialProvider(): ProviderId | null {
  return resolveInitialProvider(readConfig(), PROVIDER_PRIORITY);
}

function loadInitialModel(providerId: ProviderId | null): string {
  if (!providerId) return "";
  return getProviderConfig(providerId)?.model ?? "";
}

export function usePromptConfig(): PromptConfigContextValue {
  const ctx = useContext(PromptConfigContext);
  if (!ctx) {
    throw new Error("usePromptConfig must be used within PromptConfigProvider");
  }
  return ctx;
}

export function PromptConfigProvider({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  const toast = useToast();
  const [mode, setMode] = useState<ModeType>("agent");
  const [providerId, setProviderId] = useState<ProviderId | null>(
    () => loadInitialProvider(),
  );
  const [model, setModel] = useState<string>(() =>
    loadInitialModel(providerId),
  );
  const [keyVersion, setKeyVersion] = useState(0);

  const toggleMode = useCallback(() => {
    const idx = MODES.indexOf(mode);
    const nextIdx = (idx + 1) % MODES.length;
    let nextMode: ModeType = MODES[nextIdx]!;

    setMode(nextMode);
    if (nextMode) {
      toast.show({
        message: `Mode changed to: ${String(nextMode).slice(0, 1).toUpperCase()}${String(nextMode).slice(1)}`,
        variant: "success",
        duration: 3000,
      });
    }
  }, [mode]);

  const setProvider = useCallback(
    (id: ProviderId) => {
      setProviderId(id);
      setModel(loadInitialModel(id));
      setKeyVersion((v) => v + 1);
    },
    [],
  );

  const notifyConfigChanged = useCallback(() => {
    setKeyVersion((v) => v + 1);
  }, []);

  const { aiModel, aiModelError } = useMemo(() => {
    if (!providerId) {
      return { aiModel: null, aiModelError: null };
    }
    const resolution = resolveModel(providerId, model);
    if (resolution.ok) {
      return { aiModel: resolution.model, aiModelError: null };
    }
    return { aiModel: null, aiModelError: resolution.error };
  }, [providerId, model, keyVersion]);

  const value = useMemo(
    () => ({
      mode,
      setMode,
      toggleMode,
      model,
      setModel,
      providerId,
      setProvider,
      keyVersion,
      notifyConfigChanged,
      aiModel,
      aiModelError,
    }),
    [
      mode,
      toggleMode,
      model,
      providerId,
      setProvider,
      keyVersion,
      notifyConfigChanged,
      aiModel,
      aiModelError,
    ],
  );

  return (
    <PromptConfigContext.Provider value={value}>
      {children}
    </PromptConfigContext.Provider>
  );
}
