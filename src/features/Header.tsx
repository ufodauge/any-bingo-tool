import { isBoardCount } from "@any-bingo/engine/status.ts";
import { resolveTool, primaryTool } from "@any-bingo/engine/tools.ts";
import { toolOptionViews } from "@any-bingo/engine/views.ts";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Columns2, PanelLeft, PanelRight, Redo2, Square, Undo2 } from "lucide-react";
import { Fragment, memo, startTransition } from "react";

import { activeToolAtom } from "#/app/activeTool.ts";
import { engineScopeAtom, toolEntriesAtom } from "#/app/scope.ts";
import { redoAtom, undoAtom } from "#/app/status.ts";
import { canRedoAtom, canUndoAtom } from "#/core/state/queryParams.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconLabel } from "#/core/ui/IconLabel.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { OpenSettingsButton } from "#/features/OpenSettingsButton.tsx";
import { SeedInput } from "#/features/settings/SeedInput.tsx";
import { useBoardCount, useSetBoardCount } from "#/features/store/boardCount.ts";
import { seedScopeAtom } from "#/features/store/seed.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";
import { headerMessages } from "#/messages/header.ts";

import styles from "#/features/Header.module.css";

const BOARD_ICONS = [PanelLeft, PanelRight] as const;

const BOARD_COUNT_OPTIONS = [
  { value: 1, Icon: Square },
  { value: 2, Icon: Columns2 },
] as const;

export const Header = memo(function Header() {
  const seedScope = useAtomValue(seedScopeAtom);
  const boardCount = useBoardCount();
  const setBoardCount = useSetBoardCount();
  const tools = useAtomValue(toolEntriesAtom);
  const scope = useAtomValue(engineScopeAtom);
  const [toolId, setToolId] = useAtom(activeToolAtom);
  const activeTool = resolveTool(tools, toolId);
  const defaultTool = primaryTool(tools);
  const canUndo = useAtomValue(canUndoAtom);
  const canRedo = useAtomValue(canRedoAtom);
  const undo = useSetAtom(undoAtom);
  const redo = useSetAtom(redoAtom);

  return (
    <div className={styles.bar}>
      <div className={styles.group}>
        {activeTool !== undefined && (
          <PluginViewNodes
            pluginId={activeTool.plugin.id}
            nodes={toolOptionViews(scope, activeTool)}
          />
        )}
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
        {tools
          .filter(({ tool }) => tool.primary !== true)
          .map(({ id, tool }) => {
            const pressed = activeTool?.id === id;
            const toggle = () => setToolId(pressed ? defaultTool?.id : id);
            return (
              <IconButton
                key={id}
                Icon={iconOf(tool.icon)}
                label={tool.label}
                pressed={pressed}
                onClick={toggle}
              />
            );
          })}
        <SegmentedControl
          label={headerMessages.boardCount}
          options={BOARD_COUNT_OPTIONS}
          value={boardCount}
          onChange={(value) => isBoardCount(value) && startTransition(() => setBoardCount(value))}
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
