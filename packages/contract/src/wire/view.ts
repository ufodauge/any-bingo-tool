import {
  bool,
  enumOf,
  int,
  list,
  optional,
  struct,
  uint,
  union,
  utf8,
  type Codec,
} from "#/codec/codec.ts";
import { MARK_CELLS_MAX } from "#/limits.ts";
import {
  HOTKEYS,
  type Arrangement,
  type Choice,
  type FlowStep,
  type InputValue,
  type MenuSection,
  type Prompt,
  type StepQuota,
  type SwatchShape,
  type ViewNode,
} from "#/view.ts";
import {
  allValuesOf,
  flagCodec,
  iconNameCodec,
  iconResourceIndexCodec,
  optionalColorRefCodec,
  colorRefCodec,
  tileKeyCodec,
  boardIndexCodec,
} from "#/wire/common.ts";
import {
  WIRE_CHOICES_MAX,
  WIRE_LABEL_BYTES_MAX,
  WIRE_NODES_MAX,
  WIRE_NUMBER_MAX,
  WIRE_STEPS_MAX,
  WIRE_TEXT_BYTES_MAX,
} from "#/wire/limits.ts";

const SWATCH_SHAPES = allValuesOf<SwatchShape>()(["fill", "ring", "bar"]);
const ARRANGEMENTS = allValuesOf<Arrangement>()(["row", "wrap", "column"]);
const PROMINENCES = ["quiet", "default"] as const;
const PRESENTATIONS = ["inline", "popover"] as const;

const labelCodec = utf8({ maxBytes: WIRE_LABEL_BYTES_MAX });
const numberCodec = int({ max: WIRE_NUMBER_MAX });
const indexCodec = uint({ max: WIRE_CHOICES_MAX });

const choiceCodec: Codec<Choice> = struct({ icon: iconNameCodec, label: labelCodec });

const stepQuotaCodec: Codec<StepQuota> = struct({
  tint: optionalColorRefCodec,
  total: indexCodec,
  left: indexCodec,
});

const stepCodec: Codec<FlowStep> = struct({
  icon: iconNameCodec,
  label: labelCodec,
  tint: optionalColorRefCodec,
  quotas: list(stepQuotaCodec, { max: WIRE_CHOICES_MAX }),
});

export const wireInputValueCodec: Codec<InputValue> = union({
  none: {},
  boolean: { value: bool },
  number: { value: numberCodec },
  text: { value: utf8({ maxBytes: WIRE_TEXT_BYTES_MAX }) },
});

export const wireViewNodeCodec = <I>(intent: Codec<I>): Codec<ViewNode<I>> => {
  const nodes: Codec<ViewNode<I>[]> = list(
    lazy(() => node),
    { max: WIRE_NODES_MAX },
  );
  const single: Codec<ViewNode<I>> = lazy(() => node);
  const node = union({
    counter: { label: labelCodec, value: numberCodec, mark: optionalColorRefCodec },
    button: {
      icon: iconNameCodec,
      label: labelCodec,
      intent,
      disabled: optional(bool),
      pressed: optional(bool),
      tint: optionalColorRefCodec,
      prominence: optional(enumOf(PROMINENCES)),
      closesMenu: flagCodec,
      hotkey: optional(enumOf(HOTKEYS)),
    },
    toggle: { icon: iconNameCodec, label: labelCodec, pressed: bool, intent },
    segmented: {
      label: labelCodec,
      options: list(choiceCodec, { max: WIRE_CHOICES_MAX }),
      selected: indexCodec,
      intent,
    },
    swatches: {
      label: labelCodec,
      colors: list(colorRefCodec, { max: WIRE_CHOICES_MAX }),
      itemLabels: list(labelCodec, { max: WIRE_CHOICES_MAX }),
      shape: enumOf(SWATCH_SHAPES),
      none: optional(choiceCodec),
      selected: indexCodec,
      intent,
      closesMenu: flagCodec,
    },
    number: {
      icon: iconNameCodec,
      label: labelCodec,
      value: numberCodec,
      min: numberCodec,
      max: numberCodec,
      intent,
    },
    search: {
      icon: iconNameCodec,
      label: labelCodec,
      value: utf8({ maxBytes: WIRE_TEXT_BYTES_MAX }),
      intent,
    },
    "resource-choices": {
      label: labelCodec,
      items: list(iconResourceIndexCodec, { max: WIRE_CHOICES_MAX }),
      selected: optional(iconResourceIndexCodec),
      ring: optionalColorRefCodec,
      presentation: enumOf(PRESENTATIONS),
      intent,
    },
    "resource-image": { resource: optional(iconResourceIndexCodec), ring: optionalColorRefCodec },
    swatch: { label: labelCodec, color: colorRefCodec },
    "toggle-grid": {
      label: labelCodec,
      columns: uint({ min: 1, max: WIRE_CHOICES_MAX }),
      cells: list(
        struct({ label: labelCodec, pressed: bool, intentToOn: intent, intentToOff: intent }),
        { max: WIRE_CHOICES_MAX },
      ),
    },
    group: {
      label: optional(labelCodec),
      arrangement: enumOf(ARRANGEMENTS),
      children: nodes,
    },
    sides: { top: single, right: single, bottom: single, left: single },
    steps: {
      label: labelCodec,
      current: indexCodec,
      steps: list(stepCodec, { max: WIRE_STEPS_MAX }),
      actions: nodes,
    },
    "text-field": {
      label: labelCodec,
      value: utf8({ maxBytes: WIRE_TEXT_BYTES_MAX }),
      intent,
    },
  }) as unknown as Codec<ViewNode<I>>;
  return node;
};

function lazy<T>(resolve: () => Codec<T>): Codec<T> {
  return {
    encode: (value, out) => resolve().encode(value, out),
    decode: (input) => resolve().decode(input),
  };
}

export const wireViewNodesCodec = <I>(intent: Codec<I>): Codec<ViewNode<I>[]> =>
  list(wireViewNodeCodec(intent), { max: WIRE_NODES_MAX });

export const wireMenuSectionCodec = <I>(intent: Codec<I>): Codec<MenuSection<I>> =>
  struct({
    label: labelCodec,
    icon: iconNameCodec,
    children: wireViewNodesCodec(intent),
  });

export const wirePromptCodec = <I>(intent: Codec<I>): Codec<Prompt<I>> =>
  union({
    "pick-tile": {
      label: labelCodec,
      boardIndex: boardIndexCodec,
      candidates: list(tileKeyCodec, { max: MARK_CELLS_MAX }),
      intent,
    },
  });
