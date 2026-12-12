import { useAtom } from "jotai";
import type { CSSProperties, ReactNode } from "react";

import type { Plugin } from "#/core/plugin/definePlugin.ts";
import { Toggle } from "#/core/ui/Toggle.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { CONCEALED_COLOR } from "#/plugins/conceal/decorate.ts";
import { UNPAINTED_COLOR } from "#/plugins/fill/index.ts";

import styles from "#/plugins/conceal/Settings.module.css";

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
  <Toggle
    label={label}
    checked={(bits & bit) > 0}
    onChange={(checked) => onChange(withBit(bits, bit, checked))}
  />
);

export const ConcealSettings = ({ plugin }: { plugin: Plugin<number> }): ReactNode => {
  const [hiddenBoardBits, setHiddenBoardBits] = useAtom(plugin.stateAtom);

  return (
    <div role="group" aria-label="デフォルト色" className={styles.settings}>
      <Tooltip label="デフォルト色">
        <span
          className={styles.swatch}
          style={
            {
              "--swatch": hiddenBoardBits > 0 ? CONCEALED_COLOR : UNPAINTED_COLOR,
            } as CSSProperties
          }
        />
      </Tooltip>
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
  );
};
