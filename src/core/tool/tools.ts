// ツールの registry。プラグインが寄与した tools を並べ、選択中のツールを引く
import type { ErasedPlugin, ToolDef } from "../plugin/definePlugin";

/**
 * registry の並び順で全ツールを集める。先頭がツール未選択のときの既定 (通常の操作) になる。
 * layoutTag を渡すと、forLayout が別のレイアウトのツールを除く。forLayout のツールは registry での位置に
 * かかわらず末尾に並べる (レイアウトのプラグインは tag が小さく、先頭に来て既定のツールを奪わないように)
 */
export const collectTools = (plugins: readonly ErasedPlugin[], layoutTag?: number): ToolDef[] => {
  const all = plugins.flatMap((plugin) => plugin.tools ?? []);
  const seen = new Set<string>();
  for (const { id } of all) {
    if (seen.has(id)) {
      throw new Error(`Tool id "${id}" is duplicated`);
    }
    seen.add(id);
  }
  const visible = all.filter(
    (tool) =>
      tool.forLayout === undefined || layoutTag === undefined || tool.forLayout === layoutTag,
  );
  return [
    ...visible.filter((tool) => tool.forLayout === undefined),
    ...visible.filter((tool) => tool.forLayout !== undefined),
  ];
};

/** 保存された id が今のツールに無い (プラグインが無くなった・旧データ) ときは既定のツールに戻す */
export const resolveTool = (
  tools: readonly ToolDef[],
  toolId: string | undefined,
): ToolDef | undefined => tools.find((tool) => tool.id === toolId) ?? tools[0];
