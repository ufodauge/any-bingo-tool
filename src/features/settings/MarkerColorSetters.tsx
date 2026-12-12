import { Plus, Trash2 } from "lucide-react";

import { SettingsPanels } from "#/core/plugin/panels.tsx";
import { Button } from "#/core/ui/Button.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { randomHexColor } from "#/core/util/random.ts";
import { useSetMarkerColors, useMarkerColorsValue } from "#/features/store/colors/colors.ts";
import { commonMessages } from "#/messages/common.ts";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/settings/MarkerColorSetters.module.css";

export const MarkerColorSetters = () => {
  const setMarkerColors = useSetMarkerColors();
  const markerColors = useMarkerColorsValue();

  const updateColor = (index: number, value: string) => {
    if (setMarkerColors({ action: "try-update", index, value }) === false) {
      console.error("Failed to update colors");
    }
  };
  const removeColor = (index: number) => {
    if (setMarkerColors({ action: "try-remove", index }) === false) {
      console.error("Failed to remove color.");
    }
  };
  const addColor = () => {
    if (setMarkerColors({ action: "try-add", value: randomHexColor() }) === false) {
      console.error("failed to add color");
    }
  };

  return (
    <>
      <SettingsPanels group="marker" />
      <div role="group" aria-label={settingsMessages.markers.group} className={styles.colors}>
        {markerColors.map((color, index) => (
          <div key={index} className={styles.row}>
            <input
              type="color"
              aria-label={settingsMessages.markers.color}
              className={styles.picker}
              value={color}
              onChange={(e) => updateColor(index, e.target.value)}
            />
            <TextInput
              aria-label={settingsMessages.markers.code}
              value={color}
              onChange={(e) => updateColor(index, e.target.value)}
            />
            <IconButton
              Icon={Trash2}
              label={commonMessages.remove}
              onClick={() => removeColor(index)}
              disabled={markerColors.length <= 1}
            />
          </div>
        ))}
      </div>
      <Button onClick={addColor}>
        <Plus />
        {settingsMessages.markers.add}
      </Button>
    </>
  );
};
