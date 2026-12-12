import { useAtomValue, useSetAtom } from "jotai";
import {
  CircleAlert,
  LayoutGrid,
  List,
  RotateCcw,
  SquareCheckBig,
  SquareX,
  StarOff,
} from "lucide-react";
import { useRef, useState } from "react";

import { DialogTitle } from "#/core/ui/DialogTitle.tsx";
import { Icon } from "#/core/ui/Icon.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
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

import styles from "#/features/icons/EditIconsForm.module.css";

type ViewMode = "list" | "grid";

const VIEW_OPTIONS = [
  { value: "list", label: "リスト表示", Icon: List },
  { value: "grid", label: "グリッド表示", Icon: LayoutGrid },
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
        出現する要素
        {resourceStatus.status === "error" && (
          <Tooltip
            label={`読み込みに失敗したため、前回の内容を表示しています (${resourceStatus.message})`}
          >
            <span className={styles.warning}>
              <Icon Icon={CircleAlert} />
            </span>
          </Tooltip>
        )}
      </DialogTitle>

      {iconConfigs.length === 0 ? (
        resourceStatus.status === "loading" ? (
          <StatusIcon status="loading" label="読み込み中" />
        ) : (
          <p className={styles.empty}>アイコンがありません</p>
        )
      ) : (
        <>
          <div className={styles.toolbar}>
            <SegmentedControl
              label="表示"
              options={VIEW_OPTIONS}
              value={viewMode}
              onChange={setViewMode}
            />
            <div className={styles.actions}>
              <IconButton
                Icon={SquareCheckBig}
                label="すべて候補にする"
                onClick={() => setIconConfigs((prev) => prev.map((c) => ({ ...c, enabled: true })))}
              />
              <IconButton
                Icon={SquareX}
                label="すべて候補から外す"
                onClick={() =>
                  setIconConfigs((prev) =>
                    prev.map((c) => ({ ...c, enabled: false, required: false })),
                  )
                }
              />
              <IconButton
                Icon={StarOff}
                label="必須をすべて解除"
                onClick={() =>
                  setIconConfigs((prev) => prev.map((c) => ({ ...c, required: false })))
                }
              />
              <IconButton
                Icon={RotateCcw}
                label="初期設定に戻す"
                variant="danger"
                onClick={() => resetDialogRef.current?.showModal()}
              />
            </div>
          </div>

          {viewMode === "list" ? (
            <div className={styles.list}>
              <div className={styles.head}>
                <span />
                <span>要素</span>
                <Tooltip label="外すと盤面に出現しない">
                  <span>候補</span>
                </Tooltip>
                <Tooltip label="付けると盤面に必ず 1 つ出現する">
                  <span>必須</span>
                </Tooltip>
                <Tooltip label="候補の中での選ばれやすさの比率">
                  <span>出現率</span>
                </Tooltip>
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
          ["戻す", "reset"],
          ["キャンセル", "cancel"],
        ]}
        onConfirmed={(result) => {
          if (result === "reset") {
            resetIconConfigs();
          }
        }}
      >
        <p>すべての要素の設定（候補・必須・出現率）を初期状態に戻します。よろしいですか？</p>
      </ConfirmDialog>
    </div>
  );
};
