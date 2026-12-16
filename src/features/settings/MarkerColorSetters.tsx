import { randomHexColor } from "@any-bingo/contract/util/random.ts";
import { Code, Plus, Trash2 } from "lucide-react";
import { startTransition, useState, ViewTransition } from "react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { MarkerOwnerSelect } from "#/features/settings/MarkerOwnerSelect.tsx";
import { useSetMarkerColors, usePaletteEntries } from "#/features/store/colors/colors.ts";
import { SettingsViews } from "#/features/views/SettingsViews.tsx";
import { commonMessages } from "#/messages/common.ts";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/settings/MarkerColorSetters.module.css";

export const MarkerColorSetters = () => {
  const setMarkerColors = useSetMarkerColors();
  const markerColors = usePaletteEntries();
  const [showsCodes, setShowsCodes] = useState(false);

  const updateColor = (index: number, value: string) => {
    if (setMarkerColors({ action: "try-update", index, value }) === false) {
      console.error("Failed to update colors");
    }
  };
  const removeColor = (index: number) => {
    startTransition(() => {
      if (setMarkerColors({ action: "try-remove", index }) === false) {
        console.error("Failed to remove color.");
      }
    });
  };
  const addColor = () => {
    startTransition(() => {
      if (setMarkerColors({ action: "try-add", value: randomHexColor() }) === false) {
        console.error("failed to add color");
      }
    });
  };

  return (
    <>
      <SettingsViews group="marker" />
      <div role="group" aria-label={settingsMessages.markers.group} className={styles.colors}>
        {markerColors.map(({ color, owner }, index) => (
          <ViewTransition key={index} name={`marker-color-${index}`} enter="pop" exit="pop">
            <div className={styles.row}>
              <input
                type="color"
                aria-label={settingsMessages.markers.color}
                className={styles.picker}
                value={color}
                onChange={(e) => updateColor(index, e.target.value)}
              />
              {showsCodes && (
                <TextInput
                  aria-label={settingsMessages.markers.code}
                  className={styles.code}
                  value={color}
                  onChange={(e) => updateColor(index, e.target.value)}
                />
              )}
              <MarkerOwnerSelect
                owner={owner}
                onChange={(next) =>
                  setMarkerColors({ action: "try-set-owner", index, owner: next })
                }
              />
              <IconButton
                Icon={Trash2}
                label={commonMessages.remove}
                onClick={() => removeColor(index)}
                disabled={markerColors.length <= 1}
              />
            </div>
          </ViewTransition>
        ))}
      </div>
      <div className={styles.actions}>
        <IconButton Icon={Plus} label={settingsMessages.markers.add} onClick={addColor} />
        <IconToggle
          Icon={Code}
          label={settingsMessages.markers.showCodes}
          pressed={showsCodes}
          onPressedChange={setShowsCodes}
        />
      </div>
    </>
  );
};
