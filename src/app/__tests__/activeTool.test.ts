import { describe, expect, test } from "vite-plus/test";

import { collectTools, resolveTool } from "../../core/tool/tools";
import { toolIdFromLegacy } from "../activeTool";
import { plugins } from "../registry";

describe("旧キー board:board-operation-mode の読み替え", () => {
  test("default -> fill.cycle、paint -> fill.paint", () => {
    expect(toolIdFromLegacy('{"mode":"default"}')).toBe("fill.cycle");
    expect(toolIdFromLegacy('{"mode":"paint","currentColorIndex":2}')).toBe("fill.paint");
  });

  test("無い・壊れた・知らない mode は読み替えない (既定のツールになる)", () => {
    expect(toolIdFromLegacy(null)).toBeUndefined();
    expect(toolIdFromLegacy("{")).toBeUndefined();
    expect(toolIdFromLegacy('{"mode":"wall"}')).toBeUndefined();
    expect(toolIdFromLegacy("3")).toBeUndefined();
  });
});

describe("registry のツール", () => {
  // 通常の配置 (layout-grid, tag 1)
  const tools = collectTools(plugins, 1);

  test("fill.cycle が先頭 (既定)、次が fill.paint、縁どり・壁・キャラのツールが続く", () => {
    expect(tools.map((t) => t.id)).toEqual([
      "fill.cycle",
      "fill.paint",
      "outline.paint",
      "walls.draw",
      "pieces.place",
    ]);
    expect(resolveTool(tools, undefined)?.id).toBe("fill.cycle");
    expect(resolveTool(tools, toolIdFromLegacy('{"mode":"paint","currentColorIndex":1}'))?.id).toBe(
      "fill.paint",
    );
  });

  test("ペイント・縁どり・壁・キャラだけが付属 UI (色・キャラの選択) を持つ", () => {
    expect(tools.map((t) => t.Options !== undefined)).toEqual([false, true, true, true, true]);
  });
});

describe("自由な形のときだけ出るツール", () => {
  test("shape.edit は layout-shape (tag 3) のときだけ出て、末尾に並ぶ (既定のツールは変わらない)", () => {
    const shapeTools = collectTools(plugins, 3);
    expect(shapeTools.map((t) => t.id)).toEqual([
      "fill.cycle",
      "fill.paint",
      "outline.paint",
      "walls.draw",
      "pieces.place",
      "shape.edit",
    ]);
    expect(collectTools(plugins, 2).map((t) => t.id)).not.toContain("shape.edit");
  });

  test("保存されたツールがいまのレイアウトに無いときは既定のツールに戻る", () => {
    expect(resolveTool(collectTools(plugins, 1), "shape.edit")?.id).toBe("fill.cycle");
  });
});
