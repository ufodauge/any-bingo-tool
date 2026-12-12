import type { IconConfigWithResource } from "#/features/store/icons.ts";
import {
  nonNegativeWeightOf,
  setEnabledWithRequired,
  setRequiredWithEnabled,
  type ConfigSetter,
} from "#/features/icons/iconConfigEdits.ts";

type Props = {
  config: IconConfigWithResource;
  setConfig: ConfigSetter;
};

export const IconConfigRow = ({ config, setConfig }: Props) => {
  return (
    <div className="odd:bg-base-200/40 col-span-full grid grid-cols-subgrid items-center gap-3 rounded-md px-2 py-1">
      <img
        src={config.url}
        alt={config.label}
        className="size-8 object-scale-down"
        draggable={false}
      />
      <span className="truncate text-sm">{config.label}</span>
      <input
        type="checkbox"
        className="checkbox checkbox-sm"
        checked={config.enabled}
        onChange={(e) => setEnabledWithRequired(setConfig, e.currentTarget.checked)}
      />
      <input
        type="checkbox"
        className="checkbox checkbox-sm"
        checked={config.required}
        disabled={!config.enabled}
        onChange={(e) => setRequiredWithEnabled(setConfig, e.currentTarget.checked)}
      />
      <input
        type="number"
        className="input input-sm w-20 bg-transparent"
        value={config.weight}
        min={0}
        step={0.1}
        disabled={!config.enabled}
        onChange={(e) => setConfig("weight", nonNegativeWeightOf(e.currentTarget.valueAsNumber))}
      />
    </div>
  );
};
