import { Scale, SquareCheckBig, Star, X } from "lucide-react";
import { useState } from "react";

import { useElementProperty } from "#/core/dom/useElementProperty.ts";
import { Checkbox } from "#/core/ui/Checkbox.tsx";
import { Icon } from "#/core/ui/Icon.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconField } from "#/core/ui/IconField.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import {
  nonNegativeWeightOf,
  setEnabledWithRequired,
  setRequiredWithEnabled,
  type ConfigSetter,
} from "#/features/icons/iconConfigEdits.ts";
import type { IconConfig, IconConfigWithResource } from "#/features/store/icons.ts";
import { iconsMessages } from "#/messages/icons.ts";

import styles from "#/features/icons/IconConfigGrid.module.css";

type Props = {
  iconConfigs: IconConfigWithResource[];
  setConfigForSelection: <Key extends keyof IconConfig>(
    pathImages: string[],
    field: Key,
    value: IconConfig[Key],
  ) => void;
};

export const IconConfigGrid = ({ iconConfigs, setConfigForSelection }: Props) => {
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const setSelectionConfig: ConfigSetter = (field, value) =>
    setConfigForSelection(selectedPaths, field, value);

  const toggleSelected = (pathImage: string) =>
    setSelectedPaths((prev) =>
      prev.includes(pathImage) ? prev.filter((p) => p !== pathImage) : [...prev, pathImage],
    );

  const selectedConfigs = iconConfigs.filter((config) => selectedPaths.includes(config.pathImage));
  const hasSelection = selectedConfigs.length > 0;
  const allEnabled = selectedConfigs.every((c) => c.enabled);
  const enabledMixed = !allEnabled && selectedConfigs.some((c) => c.enabled);
  const allRequired = selectedConfigs.every((c) => c.required);
  const requiredMixed = !allRequired && selectedConfigs.some((c) => c.required);
  const enabledRef = useElementProperty<HTMLInputElement, "indeterminate">(
    "indeterminate",
    enabledMixed,
  );
  const requiredRef = useElementProperty<HTMLInputElement, "indeterminate">(
    "indeterminate",
    requiredMixed,
  );
  const weightValues = new Set(selectedConfigs.map((c) => c.weight));
  const weightMixed = weightValues.size > 1;

  return (
    <div className={styles.editor}>
      <div className={styles.tiles}>
        {iconConfigs.map((config) => (
          <button
            key={config.pathImage}
            type="button"
            title={config.label}
            aria-pressed={selectedPaths.includes(config.pathImage)}
            data-enabled={config.enabled}
            onClick={() => toggleSelected(config.pathImage)}
            className={styles.tile}
          >
            <img src={config.url} alt={config.label} className={styles.image} draggable={false} />
            {config.required && (
              <span className={styles.required}>
                <Icon Icon={Star} size="sm" />
              </span>
            )}
          </button>
        ))}
      </div>

      <div className={styles.panel}>
        <span className={styles.count}>{selectedConfigs.length}</span>
        <IconField Icon={SquareCheckBig} label={iconsMessages.columns.enabled}>
          <Checkbox
            aria-label={iconsMessages.columns.enabled}
            checked={hasSelection && allEnabled}
            disabled={!hasSelection}
            ref={enabledRef}
            onChange={(e) => setEnabledWithRequired(setSelectionConfig, e.currentTarget.checked)}
          />
        </IconField>
        <IconField Icon={Star} label={iconsMessages.columns.required}>
          <Checkbox
            aria-label={iconsMessages.columns.required}
            checked={hasSelection && allRequired}
            disabled={!hasSelection}
            ref={requiredRef}
            onChange={(e) => setRequiredWithEnabled(setSelectionConfig, e.currentTarget.checked)}
          />
        </IconField>
        <IconField Icon={Scale} label={iconsMessages.columns.weight}>
          <TextInput
            type="number"
            aria-label={iconsMessages.columns.weight}
            className={styles.weight}
            disabled={!hasSelection}
            value={weightMixed ? "" : (selectedConfigs[0]?.weight ?? "")}
            placeholder={weightMixed ? iconsMessages.mixedWeight : undefined}
            min={0}
            step={0.1}
            onChange={(e) =>
              setSelectionConfig("weight", nonNegativeWeightOf(e.currentTarget.valueAsNumber))
            }
          />
        </IconField>
        <IconButton
          Icon={X}
          label={iconsMessages.clearSelection}
          disabled={!hasSelection}
          onClick={() => setSelectedPaths([])}
        />
      </div>
    </div>
  );
};
