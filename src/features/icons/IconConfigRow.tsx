import { Checkbox } from "#/core/ui/Checkbox.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import {
  nonNegativeWeightOf,
  setEnabledWithRequired,
  setRequiredWithEnabled,
  type ConfigSetter,
} from "#/features/icons/iconConfigEdits.ts";
import type { IconConfigWithResource } from "#/features/store/icons.ts";
import { iconsMessages } from "#/messages/icons.ts";

import styles from "#/features/icons/IconConfigRow.module.css";

type Props = {
  config: IconConfigWithResource;
  setConfig: ConfigSetter;
};

export const IconConfigRow = ({ config, setConfig }: Props) => (
  <div className={styles.row}>
    <img src={config.url} alt={config.label} className={styles.image} draggable={false} />
    <span className={styles.label}>{config.label}</span>
    <Checkbox
      aria-label={iconsMessages.columns.enabled}
      checked={config.enabled}
      onChange={(e) => setEnabledWithRequired(setConfig, e.currentTarget.checked)}
    />
    {config.enabled && (
      <>
        <Checkbox
          aria-label={iconsMessages.columns.required}
          className={styles.required}
          checked={config.required}
          onChange={(e) => setRequiredWithEnabled(setConfig, e.currentTarget.checked)}
        />
        <TextInput
          type="number"
          aria-label={iconsMessages.columns.weight}
          className={styles.weight}
          value={config.weight}
          min={0}
          step={0.1}
          onChange={(e) => setConfig("weight", nonNegativeWeightOf(e.currentTarget.valueAsNumber))}
        />
      </>
    )}
  </div>
);
