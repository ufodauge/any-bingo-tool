import type { IconConfig } from "../store/icons";

export type ConfigSetter = <Key extends keyof IconConfig>(
  field: Key,
  value: IconConfig[Key],
) => void;

export const setEnabledWithRequired = (setConfig: ConfigSetter, enabled: boolean) => {
  setConfig("enabled", enabled);
  if (!enabled) {
    setConfig("required", false);
  }
};

export const setRequiredWithEnabled = (setConfig: ConfigSetter, required: boolean) => {
  setConfig("required", required);
  if (required) {
    setConfig("enabled", true);
  }
};

export const nonNegativeWeightOf = (input: number) =>
  Number.isFinite(input) ? Math.max(input, 0) : 0;
