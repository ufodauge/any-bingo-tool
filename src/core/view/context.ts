import type { InputValue } from "@any-bingo/contract/view.ts";
import { createContext, useContext } from "react";

export type IntentSink = (intent: unknown, input: InputValue) => void;

export type IconResource = { readonly id: string; readonly url: string; readonly label?: string };

const NO_INTENT_SINK: IntentSink = () => {};

export const IntentContext = createContext<IntentSink>(NO_INTENT_SINK);

export const IconResourcesContext = createContext<readonly IconResource[]>([]);

export const MenuCloseContext = createContext<(() => void) | undefined>(undefined);

export const useIntentSink = (): IntentSink => useContext(IntentContext);

export const useIconResources = (): readonly IconResource[] => useContext(IconResourcesContext);

export const useMenuClose = (): (() => void) | undefined => useContext(MenuCloseContext);
