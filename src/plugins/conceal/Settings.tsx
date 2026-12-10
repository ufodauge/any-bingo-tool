import { useAtom } from "jotai";
import type { ReactNode } from "react";

import type { Plugin } from "../../core/plugin/definePlugin";
import { UNPAINTED_COLOR } from "../fill";
import { CONCEALED_COLOR } from "./decorate";

// 「デフォルト色」の欄。未塗りのマスを伏せるかを、ボード (左・右) ごとに切り替える
// plugin は index.tsx の定義そのもの (import すると循環するので引数で受け取る)
export const ConcealSettings = ({ plugin }: { plugin: Plugin<number> }): ReactNode => {
  const [hiddenBoardBits, setHiddenBoardBits] = useAtom(plugin.stateAtom);

  return (
    <fieldset className="fieldset grid grid-cols-[1fr_auto] items-start gap-2">
      <legend className="fieldset-legend">デフォルト色</legend>
      <span
        className="border-base-content/20 size-10 rounded-full border-2"
        style={{
          backgroundColor: hiddenBoardBits > 0 ? CONCEALED_COLOR : UNPAINTED_COLOR,
        }}
      />
      <div className="grid grid-cols-2 gap-2">
        <label className="label">
          アイコンを隠す (左)
          <input
            type="checkbox"
            className="checkbox"
            checked={(hiddenBoardBits & 0b01) > 0}
            onChange={(e) =>
              setHiddenBoardBits(
                e.currentTarget.checked ? hiddenBoardBits | 0b01 : hiddenBoardBits & ~0b01,
              )
            }
          />
        </label>
        <label className="label">
          アイコンを隠す (右)
          <input
            type="checkbox"
            className="checkbox"
            checked={(hiddenBoardBits & 0b10) > 0}
            onChange={(e) =>
              setHiddenBoardBits(
                e.currentTarget.checked ? hiddenBoardBits | 0b10 : hiddenBoardBits & ~0b10,
              )
            }
          />
        </label>
      </div>
    </fieldset>
  );
};
