import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Fragment, memo } from "react";

import { useActiveToolAtom } from "#/core/plugin/context.tsx";
import { primaryTool, resolveTool, toggleableTools } from "#/core/tool/tools.ts";
import { useTools } from "#/core/tool/useTools.ts";
import { Redo2, Undo2, type LucideIcon } from "lucide-react";
import { OpenSettingsButton } from "#/features/OpenSettingsButton.tsx";
import { SeedInput } from "#/features/settings/SeedInput.tsx";
import { useBoardCount, useSetBoardCount } from "#/features/store/boardCount.ts";
import { canRedoAtom, canUndoAtom } from "#/core/state/queryParams.ts";
import { redoAtom, undoAtom } from "#/features/store/queryParams.ts";
import { isBoardCount } from "#/features/store/schemas.ts";
import { seedScopeAtom } from "#/features/store/seed.ts";
import { FilledIcon } from "#/features/common/FilledIcon.tsx";

const BOARD_LABELS = ["左", "右"];

type HistoryButtonProps = {
  label: string;
  shortcut: string;
  Icon: LucideIcon;
  disabled: boolean;
  onClick: () => void;
};

const HistoryButton = ({ label, shortcut, Icon, disabled, onClick }: HistoryButtonProps) => (
  <span className="tooltip tooltip-bottom" data-tip={`${label} (${shortcut})`}>
    <button
      type="button"
      className="btn btn-ghost btn-sm btn-circle"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <FilledIcon size={5} Icon={Icon} />
    </button>
  </span>
);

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
    <div className="bg-base-200/50 grid grid-flow-col-dense items-center justify-end gap-x-4 gap-y-1 rounded-3xl px-4 py-1 shadow-md backdrop-blur-md">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        {activeTool?.Options && <activeTool.Options />}
        <div className="flex items-center">
          <HistoryButton
            label="元に戻す"
            shortcut="Ctrl+Z"
            Icon={Undo2}
            disabled={!canUndo}
            onClick={undo}
          />
          <HistoryButton
            label="やり直す"
            shortcut="Ctrl+Shift+Z"
            Icon={Redo2}
            disabled={!canRedo}
            onClick={redo}
          />
        </div>
        {toggleableTools(tools).map((tool) => (
          <label
            key={tool.id}
            className={`label gap-1 select-none ${tool.Icon ? "tooltip tooltip-bottom" : ""}`}
            data-tip={tool.Icon ? tool.label : undefined}
          >
            <input
              type="checkbox"
              className="checkbox checkbox-sm"
              aria-label={tool.label}
              checked={activeTool?.id === tool.id}
              onChange={(e) => setToolId(e.currentTarget.checked ? tool.id : defaultTool?.id)}
            />
            {tool.Icon ? <FilledIcon size={5} Icon={tool.Icon} /> : tool.label}
          </label>
        ))}
        <select
          className="select select-sm w-auto"
          name="boardCount"
          id="boardCount"
          value={boardCount}
          onChange={(e) => {
            const value = Number(e.currentTarget.value);
            if (isBoardCount(value)) {
              setBoardCount(value);
            }
          }}
        >
          <option value={1}>1</option>
          <option value={2}>2</option>
        </select>
      </div>
      <div className="bg-base-100/60 flex min-w-0 flex-wrap items-center gap-2 rounded-3xl p-1.5 shadow">
        {seedScope === "per-board" ? (
          Array.from({ length: boardCount }, (_, i) => {
            const label = boardCount > 1 ? BOARD_LABELS[i] : undefined;
            return (
              <Fragment key={i}>
                {label && <span className="pl-2 text-sm">{label}</span>}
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
