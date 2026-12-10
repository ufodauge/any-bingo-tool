// プラグインの型と definePlugin
//
// 差し込み口 (slot) は計画書の 7 つに限る。新しい口 (辺の当たり判定・ツールのアイコンなど) は、
// それを使うプラグインと同じ PR で足す。
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける。
// React の型は import type だけにして、実行時に react・tsx を読み込まないようにしている
import { atom, type createStore, type WritableAtom } from "jotai";
import type { ComponentType, CSSProperties, FC } from "react";

import type { Placement } from "../../libs/forms.ts";
import type { SplitMix64 } from "../../libs/random.ts";
import { PLUGIN_TAG_MAX, PLUGIN_TAG_MIN } from "../state/limits.ts";
import { gameStatusAtom } from "../state/gameStatus.ts";
import type { StateSpec } from "../state/spec.ts";
import type { EdgeId, Lattice, Tile, Topology } from "../topology/topology.ts";

export type LayoutInput<O> = {
  /** レイアウトプラグイン自身の状態 */
  readonly options: O;
  /** core の boardSize */
  readonly size: number;
  readonly boardIndex: number;
  /** 配置用の乱数。共有シードでは全ボードで同じインスタンスを順に渡す (既存の盤面を変えないため) */
  readonly rng: SplitMix64;
};

export type LayoutResult = {
  readonly lattice: Lattice;
  /** 単位マスごとの有無 (0/1) */
  readonly present: Uint8Array;
  /** 割り当て順。塗りなどの状態のキーは、この並びではなく各タイルの anchor で持つ */
  readonly rects: readonly Placement[];
  /** 抽選する中身の数。grid / random 系は size² を返して今の抽選結果を保ち、外形 mask は存在するマスの数 */
  readonly contentSlots: number;
};

export type LayoutProvider<O> = {
  readonly id: string;
  readonly label: string;
  /**
   * シードを変えると分割が変わるか。scope が `tiles` の状態をシード変更でリセットするかの判定に使う。
   * 結果 (LayoutResult) ではなく提供側に持つのは、リセットの判定のたびに配置を計算しなくて済むようにするため
   */
  readonly seedDependent: boolean;
  compute(input: LayoutInput<O>): LayoutResult;
  /**
   * 設定だけで決まる格子の大きさ (compute の lattice と同じ値)。
   * タイル・辺に付く状態の行の長さを決めるたびに配置 (random 系は乱数で分割する) を計算しなくて済むようにする
   */
  lattice(input: { readonly options: O; readonly size: number }): Lattice;
};

/** 状態を持つ側 (Plugin / ErasedPlugin) から、その状態を引くのに必要な部分だけ */
export type StateOwner<T> = { readonly tag?: number; readonly state?: StateSpec<T> };

/** ツールが React の外から状態を書くための atom の store (jotai の createStore の戻り値) */
export type AtomStore = ReturnType<typeof createStore>;

/** タイルの右下に重ねる丸いバッジ (キャラなど) 1 つ */
export type TileBadge = {
  /** バッジを足したプラグイン内で一意な識別子。ツールの onBadge に渡るので、取り除く対象の特定に使う */
  readonly id: string;
  /** 丸く切り抜く画像の URL。無ければ「?」を出す (参照先が無くなったとき) */
  readonly imageUrl?: string;
  /** 画像の周りに付けるリングの CSS 色。無ければリング無し */
  readonly ringColor?: string;
};

/** タイルの見た目。decorateTile が前のプラグインの結果を受け取って返す */
export type TileAppearance = {
  /** CSS 色 */
  readonly background: string;
  /** 内側に描く縁どり。伏せていても出す (場所に付く情報なので)。color は CSS 色 */
  readonly ring?: { readonly color: string };
  /** 右下に重ねるバッジ。前から順に重なり (後のものが手前)、伏せていても出す */
  readonly badges?: readonly TileBadge[];
  readonly content:
    | { readonly kind: "icon" }
    /** 中身を伏せている。label は伏せている間に出す文字 */
    | { readonly kind: "concealed"; readonly label: string };
};

export type TileContext = {
  readonly boardIndex: number;
  readonly tile: Tile;
  /** topology.tiles の添字。伏せたときの番号は「割り当て順の添字」を出す必要がある */
  readonly tileIndex: number;
  /** core.palette (#rrggbb)。状態の値 1.. の色は palette[値 - 1] */
  readonly palette: readonly string[];
  /** アイコンリソースの画像 URL (リソースの並び順)。キャラのように「アイコンの何番目か」で持つ状態を画像にするのに使う */
  readonly iconUrls: readonly string[];
  /** 他プラグインの状態を読む (伏せる -> 塗り など)。状態の無いプラグインでは undefined */
  readonly get: <T>(plugin: StateOwner<T>) => T;
};

/** 純関数にして、atom や React を使わずに単体で検証できるようにする */
export type TileDecorator<S> = (app: TileAppearance, ctx: TileContext, state: S) => TileAppearance;

export type BoardSlotProps = { readonly boardIndex: number; readonly topology: Topology };

/**
 * 盤の上に重ねる描画に渡す、タイルの grid と同じ見た目の grid。
 * これと同じ template・gap の grid を作って同じ位置に重ねれば、JS で測らずに辺やマスの位置を指せる
 * (style にはセル幅の CSS 変数 --cell-size も入っている)
 */
export type BoardGridProps = { readonly className: string; readonly style: CSSProperties };

export type BoardOverlayProps = BoardSlotProps & { readonly gridProps: BoardGridProps };

export type CellMenuProps = BoardSlotProps & {
  readonly tile: Tile;
  readonly close: () => void;
};

export type TilePointerEvent = BoardSlotProps & {
  readonly kind: "click" | "down" | "drag-enter";
  readonly tile: Tile;
  /** ツールはイベントハンドラ (React の外) から状態を書くので、描画側の store をそのまま渡す */
  readonly store: AtomStore;
};

export type EdgePointerEvent = BoardSlotProps & {
  /** クリックは down で処理する (down の直後の click は来ない扱い)。ドラッグは drag-enter が続く */
  readonly kind: "down" | "drag-enter";
  readonly edge: EdgeId;
  readonly store: AtomStore;
};

export type BadgePointerEvent = BoardSlotProps & {
  readonly tile: Tile;
  /** クリックされたバッジの TileBadge.id */
  readonly badgeId: string;
  readonly store: AtomStore;
};

export type ToolDef = {
  /** "fill.cycle" のように `<プラグイン id>.<名前>`。localStorage に保存される */
  readonly id: string;
  readonly label: string;
  /**
   * 指定すると、この tag のレイアウトが有効なときだけヘッダーに出る (外形の編集のように、特定のレイアウトでしか
   * 意味を持たないツール用)。collectTools はこのようなツールを末尾に置き、先頭 (既定のツール) にならないようにする
   */
  readonly forLayout?: number;
  /** ヘッダーの切り替えに出すアイコン。あれば文字の代わりに出し、label はツールチップにする */
  readonly Icon?: ComponentType<{ className?: string }>;
  /** ヘッダーに出す付属 UI (ペイントの色の選択など) */
  readonly Options?: FC;
  /** `down` から pointerup までは core が 1 件の undo にまとめる */
  readonly onTile?: (e: TilePointerEvent) => void;
  /**
   * 持っていると、選ばれている間だけバッジがクリックできるようになる (持たないツールではバッジの下のタイルが押せる)。
   * バッジを押したときはタイルの onTile は呼ばれない
   */
  readonly onBadge?: (e: BadgePointerEvent) => void;
  /** true のツールが選ばれている間、core が各辺に透明の当たり判定を重ねて onEdge を呼ぶ */
  readonly edgeTargets?: boolean;
  /** 辺の当たり判定の操作。`down` から pointerup までは onTile と同じく 1 件の undo にまとめる */
  readonly onEdge?: (e: EdgePointerEvent) => void;
};

/** 設定フォームのどの枠に Settings を置くか */
export type SettingsGroup = "grid" | "marker";

export type PluginDef<S = undefined> = {
  readonly id: string;
  /**
   * URL 上の識別子。セクションの TLV タグと core.layoutTag に使う。1..127 で一意。
   * 状態もレイアウトも持たないプラグイン (fill-actions など) は省略できる
   */
  readonly tag?: number;
  readonly label: string;
  readonly state?: StateSpec<S>;
  /** 自身の state を options として受け取る */
  readonly layout?: LayoutProvider<S>;
  readonly decorateTile?: TileDecorator<S>;
  /** 小さい順に適用する。既定 0。同じなら registry の並び順 */
  readonly decorateOrder?: number;
  /** 盤の上に重ねる描画 */
  readonly BoardOverlay?: FC<BoardOverlayProps>;
  readonly tools?: readonly ToolDef[];
  /** ⋯ メニューのセクション。メニューの枠 (core) が区切り線を挟んで並べる */
  readonly CellMenuSection?: FC<CellMenuProps>;
  readonly panels?: {
    readonly BoardHeader?: FC<BoardSlotProps>;
    readonly TeamColumn?: FC<{ teamIndex: number }>;
    readonly Settings?: FC;
    /** Settings を置く枠。Settings があるときは必須 */
    readonly settingsGroup?: SettingsGroup;
  };
};

export type Plugin<S> = PluginDef<S> & {
  /** gameStatus の該当セクションを読み書きする。状態を持たないプラグインでは常に undefined */
  readonly stateAtom: WritableAtom<S, [S], void>;
};

/** 状態の型を消したプラグイン。registry が型の異なるプラグインを 1 つの配列に並べるために使う */
export type ErasedPlugin = PluginDef<unknown>;

/** PluginDef (definePlugin を通す前の定義) の状態の型を消す。codec だけが要る node 側の registry が使う */
export const eraseDef = <S>(def: PluginDef<S>): ErasedPlugin =>
  // StateSpec<S> は関数の引数に S を取るので StateSpec<unknown> へ代入できない。
  // registry の中では decode 済みの値を同じ spec にしか渡さないので、型だけ消してよい
  def as unknown as ErasedPlugin;

export const erasePlugin = <S>(plugin: Plugin<S>): ErasedPlugin => eraseDef(plugin);

const isValidTag = (tag: number): boolean =>
  Number.isInteger(tag) && tag >= PLUGIN_TAG_MIN && tag <= PLUGIN_TAG_MAX;

const memoizeEmpty = <S>(empty: () => S): (() => S) => {
  let cached: { value: S } | undefined;
  return () => (cached ??= { value: empty() }).value;
};

export const definePlugin = <S = undefined>(def: PluginDef<S>): Plugin<S> => {
  const { tag } = def;
  // tag は URL のセクションと layoutTag にだけ使う。どちらにも関わらないプラグインは持たなくてよい
  const tagOk =
    tag === undefined ? def.state === undefined && def.layout === undefined : isValidTag(tag);
  if (!tagOk) {
    throw new Error(`Plugin "${def.id}": tag must be ${PLUGIN_TAG_MIN}..${PLUGIN_TAG_MAX}`);
  }
  if (def.panels?.Settings !== undefined && def.panels.settingsGroup === undefined) {
    throw new Error(`Plugin "${def.id}": panels.Settings needs settingsGroup`);
  }

  // empty() の参照が毎回変わると、未設定のセクションを読むたびに再描画が起きる
  const state = def.state && { ...def.state, empty: memoizeEmpty(def.state.empty) };

  const stateAtom: WritableAtom<S, [S], void> = state
    ? atom(
        (get) => (get(gameStatusAtom).sections[tag!] as S | undefined) ?? state.empty(),
        (get, set, next: S) => {
          const status = structuredClone(get(gameStatusAtom));
          status.sections[tag!] = next;
          set(gameStatusAtom, status);
        },
      )
    : atom(
        () => undefined as S,
        () => {},
      );

  return { ...def, state, stateAtom };
};

/** プラグインの並びの検査。tag と id の重複は URL の解釈を曖昧にするので起動時に弾く */
export const assertUniquePlugins = (plugins: readonly ErasedPlugin[]): void => {
  const tags = new Map<number, string>();
  const ids = new Set<string>();
  for (const { id, tag } of plugins) {
    if (tag !== undefined) {
      const owner = tags.get(tag);
      if (owner !== undefined) {
        throw new Error(`Plugin tag ${tag} is used by both "${owner}" and "${id}"`);
      }
      tags.set(tag, id);
    }
    if (ids.has(id)) {
      throw new Error(`Plugin id "${id}" is duplicated`);
    }
    ids.add(id);
  }
};
