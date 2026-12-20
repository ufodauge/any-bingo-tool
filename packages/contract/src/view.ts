import type { ColorRef } from "#/color.ts";
import type { IconName } from "#/icon.ts";
import type { IconResourceIndex } from "#/ports/icons.ts";
import type { TileKey } from "#/topology/topology.ts";

export type Choice = { readonly icon: IconName; readonly label: string };

export type SwatchShape = "fill" | "ring" | "bar";

export type Arrangement = "row" | "wrap" | "column" | "table";

export const HOTKEYS = ["enter"] as const;

export type Hotkey = (typeof HOTKEYS)[number];

export type StepQuota = {
  readonly tint?: ColorRef;
  readonly total: number;
  readonly left: number;
};

export type FlowStep = {
  readonly icon: IconName;
  readonly label: string;
  readonly tint?: ColorRef;
  readonly quotas: readonly StepQuota[];
};

export type LogEntry = {
  readonly id: string;
  readonly label: string;
  readonly amount?: number;
  readonly fresh?: true;
};

export type ToggleGridCell<I> = {
  readonly label: string;
  readonly pressed: boolean;
  readonly intentToOn: I;
  readonly intentToOff: I;
};

export type ViewNode<I> =
  | {
      readonly kind: "counter";
      readonly label: string;
      readonly value: number;
      readonly mark?: ColorRef;
    }
  | {
      readonly kind: "button";
      readonly icon: IconName;
      readonly label: string;
      readonly intent: I;
      readonly disabled?: boolean;
      readonly pressed?: boolean;
      readonly tint?: ColorRef;
      readonly prominence?: "quiet" | "default" | "primary";
      readonly closesMenu?: true;
      readonly hotkey?: Hotkey;
    }
  | {
      readonly kind: "log";
      readonly label: string;
      readonly capacity: number;
      readonly entries: readonly LogEntry[];
    }
  | {
      readonly kind: "toggle";
      readonly icon: IconName;
      readonly label: string;
      readonly pressed: boolean;
      readonly intent: I;
    }
  | {
      readonly kind: "segmented";
      readonly icon?: IconName;
      readonly label: string;
      readonly options: readonly Choice[];
      readonly selected: number;
      readonly intent: I;
    }
  | {
      readonly kind: "swatches";
      readonly label: string;
      readonly colors: readonly ColorRef[];
      readonly itemLabels: readonly string[];
      readonly itemTooltips?: false;
      readonly shape: SwatchShape;
      readonly none?: Choice;
      readonly selected: number;
      readonly intent: I;
      readonly closesMenu?: true;
    }
  | {
      readonly kind: "number";
      readonly icon: IconName;
      readonly label: string;
      readonly value: number;
      readonly min: number;
      readonly max: number;
      readonly intent: I;
    }
  | {
      readonly kind: "text-field";
      readonly label: string;
      readonly value: string;
      readonly multiline?: true;
      readonly intent: I;
    }
  | {
      readonly kind: "resource-choices";
      readonly label: string;
      readonly items: readonly IconResourceIndex[];
      readonly selected?: IconResourceIndex;
      readonly ring?: ColorRef;
      readonly presentation: "inline" | "popover";
      readonly intent: I;
    }
  | {
      readonly kind: "resource-image";
      readonly resource?: IconResourceIndex;
      readonly ring?: ColorRef;
    }
  | { readonly kind: "swatch"; readonly label?: string; readonly color: ColorRef }
  | {
      readonly kind: "toggle-grid";
      readonly label: string;
      readonly columns: number;
      readonly cells: readonly ToggleGridCell<I>[];
    }
  | {
      readonly kind: "group";
      readonly label?: string;
      readonly arrangement: Arrangement;
      readonly children: readonly ViewNode<I>[];
    }
  | {
      readonly kind: "disclosure";
      readonly icon: IconName;
      readonly label: string;
      readonly children: readonly ViewNode<I>[];
    }
  | {
      readonly kind: "sides";
      readonly top: ViewNode<I>;
      readonly right: ViewNode<I>;
      readonly bottom: ViewNode<I>;
      readonly left: ViewNode<I>;
    }
  | {
      readonly kind: "steps";
      readonly label: string;
      readonly current: number;
      readonly steps: readonly FlowStep[];
      readonly actions: readonly ViewNode<I>[];
    };

export type InputValue =
  | { readonly kind: "none" }
  | { readonly kind: "boolean"; readonly value: boolean }
  | { readonly kind: "number"; readonly value: number }
  | { readonly kind: "text"; readonly value: string };

export const NO_INPUT: InputValue = { kind: "none" };

export type MenuSection<I> = {
  readonly label?: string;
  readonly icon: IconName;
  readonly children: readonly ViewNode<I>[];
};

export type Prompt<I> = {
  readonly kind: "pick-tile";
  readonly label: string;
  readonly boardIndex: number;
  readonly candidates: readonly TileKey[];
  readonly intent: I;
};

export const numberInputOf = (input: InputValue): number | undefined =>
  input.kind === "number" ? input.value : undefined;

export const booleanInputOf = (input: InputValue): boolean | undefined =>
  input.kind === "boolean" ? input.value : undefined;

export const textInputOf = (input: InputValue): string | undefined =>
  input.kind === "text" ? input.value : undefined;
