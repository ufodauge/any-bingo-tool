import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Fragment, memo } from "react";

import { useActiveToolAtom } from "../core/plugin/context";
import { resolveTool } from "../core/tool/tools";
import { useTools } from "../core/tool/useTools";
import { Redo2, Undo2 } from "lucide-react";
import { OpenSettingsButton } from "./OpenSettingsButton";
import { SeedInput } from "./settings/SeedInput";
import { useBoardCount, useSetBoardCount } from "./store/boardCount";
import { canRedoAtom, canUndoAtom } from "../core/state/queryParams";
import { redoAtom, undoAtom } from "./store/queryParams";
import { isBoardCount } from "./store/schemas";
import { seedScopeAtom } from "./store/seed";

const BOARD_LABELS = ["左", "右"];

export const Header = memo(function Header() {
  const seedScope = useAtomValue(seedScopeAtom);
  const boardCount = useBoardCount();
  const setBoardCount = useSetBoardCount();
  const tools = useTools();
  const [toolId, setToolId] = useAtom(useActiveToolAtom());
  // 先頭のツールが通常の操作で、それ以外はヘッダーのチェックで入る・抜ける
  const activeTool = resolveTool(tools, toolId);
  const defaultTool = tools[0];
  const canUndo = useAtomValue(canUndoAtom);
  const canRedo = useAtomValue(canRedoAtom);
  const undo = useSetAtom(undoAtom);
  const redo = useSetAtom(redoAtom);

  return (
    <div className="bg-base-200/50 grid grid-flow-col-dense items-center justify-end gap-x-4 gap-y-1 rounded-3xl px-4 py-1 shadow-md backdrop-blur-md">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        {activeTool?.Options && <activeTool.Options />}
        <div className="flex items-center">
          <span className="tooltip tooltip-bottom" data-tip="元に戻す (Ctrl+Z)">
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-circle"
              aria-label="元に戻す"
              disabled={!canUndo}
              onClick={undo}
            >
              <span className="size-5 fill-current">
                <Undo2 className="size-full" />
              </span>
            </button>
          </span>
          <span className="tooltip tooltip-bottom" data-tip="やり直す (Ctrl+Shift+Z)">
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-circle"
              aria-label="やり直す"
              disabled={!canRedo}
              onClick={redo}
            >
              <span className="size-5 fill-current">
                <Redo2 className="size-full" />
              </span>
            </button>
          </span>
        </div>
        {tools.slice(1).map((tool) => (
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
              onChange={(e) => setToolId(e.currentTarget.checked ? tool.id : defaultTool!.id)}
            />
            {tool.Icon ? (
              <span className="size-5 fill-current">
                <tool.Icon className="size-full" />
              </span>
            ) : (
              tool.label
            )}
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
