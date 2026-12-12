import { useAtomValue, useSetAtom } from "jotai";
import {
  CircleAlert,
  LayoutGrid,
  List,
  RotateCcw,
  Scale,
  Shapes,
  SquareCheckBig,
  SquareX,
  Star,
  StarOff,
} from "lucide-react";
import { useRef, useState } from "react";

import { DialogTitle } from "#/core/ui/DialogTitle.tsx";
import { Icon } from "#/core/ui/Icon.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconLabel } from "#/core/ui/IconLabel.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { ConfirmDialog } from "#/features/common/ConfirmDialog.tsx";
import { IconConfigGrid } from "#/features/icons/IconConfigGrid.tsx";
import { IconConfigRow } from "#/features/icons/IconConfigRow.tsx";
import { StatusIcon } from "#/features/settings/StatusIcon.tsx";
import { iconResourceStatusAtom } from "#/features/store/iconResource.ts";
import {
  iconConfigsAtom,
  iconConfigsWithResourceAtom,
  resetIconConfigsAtom,
} from "#/features/store/icons.ts";
import { commonMessages } from "#/messages/common.ts";
import { iconsMessages } from "#/messages/icons.ts";

import styles from "#/features/icons/EditIconsForm.module.css";

type ViewMode = "list" | "grid";

const VIEW_OPTIONS = [
  { value: "list", label: iconsMessages.view.list, Icon: List },
  { value: "grid", label: iconsMessages.view.grid, Icon: LayoutGrid },
] as const;

export const EditIconsForm = () => {
  const iconConfigs = useAtomValue(iconConfigsWithResourceAtom);
  const setIconConfigs = useSetAtom(iconConfigsAtom);
  const resourceStatus = useAtomValue(iconResourceStatusAtom);
  const resetIconConfigs = useSetAtom(resetIconConfigsAtom);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const resetDialogRef = useRef<HTMLDialogElement>(null);

  return (
    <div className={styles.form}>
      <DialogTitle>
        {iconsMessages.title}
        {resourceStatus.status === "error" && (
          <Tooltip label={iconsMessages.loadFailedShowingPrevious(resourceStatus.message)}>
            <span className={styles.warning}>
              <Icon Icon={CircleAlert} />
            </span>
          </Tooltip>
        )}
      </DialogTitle>

      {iconConfigs.length === 0 ? (
        resourceStatus.status === "loading" ? (
          <StatusIcon status="loading" label={commonMessages.loading} />
        ) : (
          <p className={styles.empty}>{iconsMessages.empty}</p>
        )
      ) : (
        <>
          <div className={styles.toolbar}>
            <SegmentedControl
              label={iconsMessages.view.label}
              options={VIEW_OPTIONS}
              value={viewMode}
              onChange={setViewMode}
            />
            <div className={styles.actions}>
              <IconButton
                Icon={SquareCheckBig}
                label={iconsMessages.enableAll}
                onClick={() => setIconConfigs((prev) => prev.map((c) => ({ ...c, enabled: true })))}
              />
              <IconButton
                Icon={SquareX}
                label={iconsMessages.disableAll}
                onClick={() =>
                  setIconConfigs((prev) =>
                    prev.map((c) => ({ ...c, enabled: false, required: false })),
                  )
                }
              />
              <IconButton
                Icon={StarOff}
                label={iconsMessages.clearRequired}
                onClick={() =>
                  setIconConfigs((prev) => prev.map((c) => ({ ...c, required: false })))
                }
              />
              <IconButton
                Icon={RotateCcw}
                label={iconsMessages.reset}
                variant="danger"
                onClick={() => resetDialogRef.current?.showModal()}
              />
            </div>
          </div>

          {viewMode === "list" ? (
            <div className={styles.list}>
              <div className={styles.head}>
                <span />
                <IconLabel Icon={Shapes} label={iconsMessages.columns.element} />
                <IconLabel
                  Icon={SquareCheckBig}
                  label={`${iconsMessages.columns.enabled}: ${iconsMessages.columns.enabledHint}`}
                />
                <IconLabel
                  Icon={Star}
                  label={`${iconsMessages.columns.required}: ${iconsMessages.columns.requiredHint}`}
                />
                <IconLabel
                  Icon={Scale}
                  label={`${iconsMessages.columns.weight}: ${iconsMessages.columns.weightHint}`}
                />
              </div>
              {iconConfigs.map((config) => (
                <IconConfigRow
                  key={config.pathImage}
                  config={config}
                  setConfig={(field, value) =>
                    setIconConfigs((prev) =>
                      prev.map((c) =>
                        c.pathImage === config.pathImage ? { ...c, [field]: value } : c,
                      ),
                    )
                  }
                />
              ))}
            </div>
          ) : (
            <IconConfigGrid
              iconConfigs={iconConfigs}
              setConfigForSelection={(pathImages, field, value) => {
                const targets = new Set(pathImages);
                setIconConfigs((prev) =>
                  prev.map((c) => (targets.has(c.pathImage) ? { ...c, [field]: value } : c)),
                );
              }}
            />
          )}
        </>
      )}

      <ConfirmDialog
        ref={resetDialogRef}
        selectees={[
          [iconsMessages.resetDialog.confirm, "reset"],
          [iconsMessages.resetDialog.cancel, "cancel"],
        ]}
        onConfirmed={(result) => {
          if (result === "reset") {
            resetIconConfigs();
          }
        }}
      >
        <p>{iconsMessages.resetDialog.body}</p>
      </ConfirmDialog>
    </div>
  );
};
