import { useAtom } from "jotai";
import { PanelLeftClose, PanelRightClose } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import type { Plugin } from "#/core/plugin/definePlugin.ts";
import type { IconComponent } from "#/core/ui/Icon.tsx";
import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { concealMessages } from "#/messages/plugins/conceal.ts";
import { CONCEALED_COLOR } from "#/plugins/conceal/decorate.ts";
import { UNPAINTED_COLOR } from "#/plugins/fill/index.ts";

import styles from "#/plugins/conceal/Settings.module.css";

const LEFT_BOARD_BIT = 0b01;
const RIGHT_BOARD_BIT = 0b10;

const withBit = (bits: number, bit: number, on: boolean): number => (on ? bits | bit : bits & ~bit);

type BoardToggleProps = {
  Icon: IconComponent;
  label: string;
  bit: number;
  bits: number;
  onChange: (bits: number) => void;
};

const BoardToggle = ({ Icon, label, bit, bits, onChange }: BoardToggleProps): ReactNode => (
  <IconToggle
    Icon={Icon}
    label={label}
    pressed={(bits & bit) > 0}
    onPressedChange={(on) => onChange(withBit(bits, bit, on))}
  />
);

export const ConcealSettings = ({ plugin }: { plugin: Plugin<number> }): ReactNode => {
  const [hiddenBoardBits, setHiddenBoardBits] = useAtom(plugin.stateAtom);

  return (
    <div role="group" aria-label={concealMessages.defaultColor} className={styles.settings}>
      <Tooltip label={concealMessages.defaultColor}>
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
        Icon={PanelLeftClose}
        label={concealMessages.hideIconsLeft}
        bit={LEFT_BOARD_BIT}
        bits={hiddenBoardBits}
        onChange={setHiddenBoardBits}
      />
      <BoardToggle
        Icon={PanelRightClose}
        label={concealMessages.hideIconsRight}
        bit={RIGHT_BOARD_BIT}
        bits={hiddenBoardBits}
        onChange={setHiddenBoardBits}
      />
    </div>
  );
};
