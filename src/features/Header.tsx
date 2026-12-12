import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Columns2, PanelLeft, PanelRight, Redo2, Square, Undo2 } from "lucide-react";
import { Fragment, memo } from "react";

import { useActiveToolAtom } from "#/core/plugin/context.ts";
import { canRedoAtom, canUndoAtom } from "#/core/state/queryParams.ts";
import { primaryTool, resolveTool, toggleableTools } from "#/core/tool/tools.ts";
import { useTools } from "#/core/tool/useTools.ts";
import { Button } from "#/core/ui/Button.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconLabel } from "#/core/ui/IconLabel.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { OpenSettingsButton } from "#/features/OpenSettingsButton.tsx";
import { SeedInput } from "#/features/settings/SeedInput.tsx";
import { useBoardCount, useSetBoardCount } from "#/features/store/boardCount.ts";
import { redoAtom, undoAtom } from "#/features/store/queryParams.ts";
import { isBoardCount } from "#/features/store/schemas.ts";
import { seedScopeAtom } from "#/features/store/seed.ts";
import { headerMessages } from "#/messages/header.ts";

import styles from "#/features/Header.module.css";

const BOARD_ICONS = [PanelLeft, PanelRight] as const;

const BOARD_COUNT_OPTIONS = [
  { value: 1, label: headerMessages.oneBoard, Icon: Square },
  { value: 2, label: headerMessages.twoBoards, Icon: Columns2 },
] as const;

export const Header = memo(function Header() {
  const seedScope = useAtomValue(seedScopeAtom);
  const boardCount = useBoardCount();
  const setBoardCount = useSetBoardCount();
  const tools = useTools();
  const [toolId, setToolId] = useAtom(useActiveToolAtom());
  const activeTool = resolveTool(tools, toolId);
  const defaultTool = primaryTool(tools);
  const canUndo = useAtomValue(canUndoAtom);
  const canRedo = useAtomValue(canRedoAtom);
  const undo = useSetAtom(undoAtom);
  const redo = useSetAtom(redoAtom);

  return (
    <div className={styles.bar}>
      <div className={styles.group}>
        {activeTool?.Options && <activeTool.Options />}
        <div className={styles.history}>
          <IconButton
            Icon={Undo2}
            label={headerMessages.undo}
            shortcut="Ctrl+Z"
            disabled={!canUndo}
            onClick={undo}
          />
          <IconButton
            Icon={Redo2}
            label={headerMessages.redo}
            shortcut="Ctrl+Shift+Z"
            disabled={!canRedo}
            onClick={redo}
          />
        </div>
        {toggleableTools(tools).map(({ id, label, Icon }) => {
          const pressed = activeTool?.id === id;
          const toggle = () => setToolId(pressed ? defaultTool?.id : id);
          return Icon ? (
            <IconButton key={id} Icon={Icon} label={label} pressed={pressed} onClick={toggle} />
          ) : (
            <Button key={id} variant="quiet" pressed={pressed} onClick={toggle}>
              {label}
            </Button>
          );
        })}
        <SegmentedControl
          label={headerMessages.boardCount}
          options={BOARD_COUNT_OPTIONS}
          value={boardCount}
          onChange={(value) => isBoardCount(value) && setBoardCount(value)}
        />
      </div>
      <div className={styles.seeds}>
        {seedScope === "per-board" ? (
          Array.from({ length: boardCount }, (_, i) => {
            const label = boardCount > 1 ? headerMessages.boardNames[i] : undefined;
            return (
              <Fragment key={i}>
                {label && <IconLabel Icon={BOARD_ICONS[i]} label={label} />}
                <SeedInput boardIndex={i} label={label} />
              </Fragment>
            );
          })
        ) : (
          <SeedInput />
        )}
        <OpenSettingsButton />
      </div>
    </div>
  );
});
