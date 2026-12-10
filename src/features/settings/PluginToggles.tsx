import { useAtomValue, useSetAtom } from "jotai";
import { Puzzle } from "lucide-react";
import type { ReactNode } from "react";

import { allPluginsAtom, pluginAvailabilityAtom, togglePluginAtom } from "../../app/pluginAtoms";

export const PluginToggles = (): ReactNode => {
  const plugins = useAtomValue(allPluginsAtom);
  const availability = useAtomValue(pluginAvailabilityAtom);
  const toggle = useSetAtom(togglePluginAtom);
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="機能">
      {plugins.map(({ id, label, Icon = Puzzle }) => {
        const state = availability.get(id) ?? "off";
        const locked = state === "locked" || state === "blocked";
        return (
          <span key={id} className="tooltip" data-tip={label}>
            <label
              className={`btn btn-sm btn-square ${state === "on" || state === "locked" ? "btn-primary" : "btn-ghost"} ${locked ? "btn-disabled" : ""}`}
            >
              <input
                type="checkbox"
                className="hidden"
                aria-label={label}
                checked={state === "on" || state === "locked"}
                disabled={locked}
                onChange={() => toggle(id)}
              />
              <Icon className="size-5" />
            </label>
          </span>
        );
      })}
    </div>
  );
};
