import { useAtom } from "jotai";
import type { ReactNode } from "react";

import type { Plugin } from "#/core/plugin/definePlugin.ts";
import { UNPAINTED_COLOR } from "#/plugins/fill/index.tsx";
import { CONCEALED_COLOR } from "#/plugins/conceal/decorate.ts";

const LEFT_BOARD_BIT = 0b01;
const RIGHT_BOARD_BIT = 0b10;

const withBit = (bits: number, bit: number, on: boolean): number => (on ? bits | bit : bits & ~bit);

type BoardToggleProps = {
  label: string;
  bit: number;
  bits: number;
  onChange: (bits: number) => void;
};

const BoardToggle = ({ label, bit, bits, onChange }: BoardToggleProps): ReactNode => (
  <label className="label">
    {label}
    <input
      type="checkbox"
      className="checkbox"
      checked={(bits & bit) > 0}
      onChange={(e) => onChange(withBit(bits, bit, e.currentTarget.checked))}
    />
  </label>
);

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
        <BoardToggle
          label="アイコンを隠す (左)"
          bit={LEFT_BOARD_BIT}
          bits={hiddenBoardBits}
          onChange={setHiddenBoardBits}
        />
        <BoardToggle
          label="アイコンを隠す (右)"
          bit={RIGHT_BOARD_BIT}
          bits={hiddenBoardBits}
          onChange={setHiddenBoardBits}
        />
      </div>
    </fieldset>
  );
};
