import { describe, expect, test } from "vite-plus/test";

import type { ErasedPlugin } from "#/core/plugin/definePlugin.ts";
import { deriveEnabledPlugins, pluginAvailabilities } from "#/app/enabledPlugins.ts";
import { codecPlugins } from "#/app/codecRegistry.ts";
import { fillActionsPlugin } from "#/plugins/fill-actions/index.tsx";

const GRID_TAG = 1;
const RANDOM_TAG = 2;
const SHAPE_TAG = 3;

const all: readonly ErasedPlugin[] = [
  ...codecPlugins,
  { id: fillActionsPlugin.id, label: "fill-actions", requires: ["fill"] },
  { id: "chain", label: "chain", requires: ["fill-actions"] },
];

const offOf = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, false]));

const idsOf = (overrides: Record<string, boolean>, layoutTag = GRID_TAG) =>
  deriveEnabledPlugins({ plugins: all, overrides, layoutTag }).map((p) => p.id);

describe("enabledPlugins", () => {
  test("何も切り替えていなければ、既定でオフと宣言したもの以外が有効", () => {
    expect(idsOf({})).toEqual(all.filter((p) => !p.disabledByDefault).map((p) => p.id));
    expect(idsOf({})).not.toContain("pieces");
  });

  test("既定でオフのものは、オンに切り替えると有効になり、オフに戻すと外れる", () => {
    expect(idsOf({ pieces: true })).toContain("pieces");
    expect(idsOf({ pieces: false })).not.toContain("pieces");
  });

  test("既定でオンのものを切り替えなければ、保存した値が無くても有効", () => {
    expect(idsOf({ pieces: true })).toContain("walls");
  });

  test("オフにしたプラグインだけが外れる", () => {
    const ids = idsOf(offOf("walls"));
    expect(ids).not.toContain("walls");
    expect(ids).toContain("replace-content");
  });

  test("requires を満たさないものは推移的に外れる", () => {
    const ids = idsOf(offOf("fill"));
    expect(ids).not.toContain("conceal");
    expect(ids).not.toContain("score");
    expect(ids).not.toContain("fill-actions");
    expect(ids).not.toContain("chain");
    expect(ids).toContain("outline");
  });

  test("途中だけオフにすると、それに依存するものだけが外れる", () => {
    const ids = idsOf(offOf("fill-actions"));
    expect(ids).not.toContain("chain");
    expect(ids).toContain("conceal");
  });

  test("いま有効なレイアウトのプラグインはオフにしても外れない", () => {
    expect(idsOf(offOf("layout-random-rects"), RANDOM_TAG)).toContain("layout-random-rects");
    expect(idsOf(offOf("layout-random-rects"), GRID_TAG)).not.toContain("layout-random-rects");
    expect(idsOf(offOf("layout-shape"), SHAPE_TAG)).toContain("layout-shape");
  });

  test("layout-grid は常に有効", () => {
    expect(idsOf(offOf("layout-grid"), RANDOM_TAG)).toContain("layout-grid");
  });

  test("availability: on / off / locked / blocked", () => {
    const states = pluginAvailabilities({
      plugins: all,
      overrides: offOf("fill", "walls"),
      layoutTag: SHAPE_TAG,
    });
    expect(states.get("fill")).toBe("off");
    expect(states.get("walls")).toBe("off");
    expect(states.get("conceal")).toBe("blocked");
    expect(states.get("layout-grid")).toBe("locked");
    expect(states.get("layout-shape")).toBe("locked");
    expect(states.get("pieces")).toBe("off");
    expect(states.get("replace-content")).toBe("on");
  });
});
