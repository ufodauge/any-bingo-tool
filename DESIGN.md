---
name: any-bingo-tool
description: 配信向けビンゴ盤の操作画面。盤面が主役で、UI は静かな道具。
colors:
  bg: "oklch(98.5% 0.003 250)"
  surface: "oklch(96% 0.004 250)"
  raised: "oklch(100% 0 0)"
  text: "oklch(22% 0.01 250)"
  text-muted: "oklch(45% 0.01 250)"
  border: "oklch(88% 0.006 250)"
  accent: "oklch(52% 0.17 255)"
  danger: "oklch(52% 0.19 25)"
typography:
  body:
    fontFamily: "system-ui, Hiragino Sans, Yu Gothic UI, Meiryo, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, Hiragino Sans, Yu Gothic UI, Meiryo, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.25
  heading:
    fontFamily: "system-ui, Hiragino Sans, Yu Gothic UI, Meiryo, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  sm: "0.25rem"
  md: "0.5rem"
  lg: "0.75rem"
spacing:
  1: "0.25rem"
  2: "0.5rem"
  3: "0.75rem"
  4: "1rem"
  6: "1.5rem"
  8: "2rem"
components:
  button:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    height: "2rem"
    padding: "0 0.75rem"
  button-pressed:
    textColor: "{colors.accent}"
---

# Design System: any-bingo-tool

## Overview

**Creative North Star: "道具箱の工具"**

盤面を扱うための工具が、盤面の外に並んでいる。どの工具も同じ形で、使うときだけ色が付く。UI は配信の観客には見えない前提で、主催者が迷わず触れることを優先する。

システムの色はほぼ中立色だけで、青 (accent) は「選択中・有効・フォーカス」の状態にだけ使う。赤 (danger) は取り返しのつかない操作にだけ使う。盤面の塗りの色はユーザーのデータで、トークンではない。

**Key Characteristics:**

- 中立色 + 状態のための 1 色
- 影は浮かぶもの (ダイアログ・メニュー・ツールチップ) にだけ
- 1 つの文字ファミリー、4 段階の大きさ、太字は見出しだけ
- 部品は少数で、画面ごとの装飾を持たない

## Colors

中立色は青みのある灰色 (色相 250、彩度 0.01 前後)。ライトとダークは `light-dark()` で切り替え、`prefers-color-scheme` に従う。設定で `data-theme="light" | "dark"` を付けると固定できる。

### Neutral

- **bg**: ページの地。盤面の背景。
- **surface**: ツールバーとサイドパネルの地。
- **raised**: ボタン・ダイアログ・メニューの面。
- **field**: 入力欄の面。
- **border / border-strong**: 区切り線 / 入力の枠。
- **text / text-muted**: 本文 / 補助。

### Accent

- **accent / accent-soft / accent-text**: 選択中・有効・フォーカスリング。塗りは `accent-soft` (薄い色味) で、濃い塗りは使わない。

### Danger

- **danger / danger-soft**: 削除などの危険操作の文字と枠。

### Named Rules

**The One Accent Rule.** 青は状態を表すときだけ使う。装飾や「主ボタン」には使わない。

**The Data Colors Rule.** 塗りのパレットはユーザーのデータ。システムの色と混ぜず、`Swatch` で見せる。

## Typography

**Font:** `--font-sans` (system-ui と日本語の UI フォント)。見出し・ラベル・本文・数値を 1 つで担う。

### Hierarchy

- **Heading** (`--text-lg`, 600): ダイアログの見出しだけ。
- **Body** (`--text-md`, 400, 行間 1.5): 本文。
- **Label** (`--text-sm`, 400): ボタン・入力・設定の項目名。操作部品の標準。
- **Caption** (`--text-xs`, 400): ツールチップと補足の数値。

数値は `font-variant-numeric: tabular-nums`。太字 (`--weight-strong`) は見出しだけ。

## Layout

盤面 (左または上) とチーム一覧 (右または下) の 2 領域を、コンテナクエリの向きで切り替える。上にツールバーが 1 本。余白は `--space-*` の段階 (4px 基準の 0.25 / 0.5 / 0.75 / 1 / 1.5 / 2rem) だけ。関連するものは詰め (`--space-1`〜`--space-2`)、区画の間は広く (`--space-4` 以上)。

配置は CSS の関係で宣言する (grid の同じ領域・`place-self`・`gap`・`translate`・anchor positioning)。

## Elevation & Depth

平らが基本で、区切りは境界線と地の色の差で作る。影は浮かぶ面だけが持つ。

**Shadow Vocabulary:** `--shadow-overlay` (オフセットとぼかしのある 2 層)。ダイアログ・メニュー。ツールチップは影なしで境界線だけ。

## Shapes

角丸は `--radius-sm` (部品内の小さな面)、`--radius-md` (ボタン・入力・メニュー)、`--radius-lg` (ダイアログ)、`--radius-full` (スイッチ・色見本)。枠は `--border-width` (1px) の全周。片側だけの枠線で強調しない。

## Components

部品は `src/core/ui/` にあり、画面側は部品だけを使う。

- **Button** (default / quiet / danger): 枠付きの raised 面。quiet は枠なし、danger は赤い文字と枠。`pressed` の間は accent の枠と薄い塗り。
- **IconButton**: 操作名のツールチップ付きの正方形ボタン。既定は quiet。アイコンは操作ごとに別のものを選ぶ。
- **Toggle / Checkbox / Slider / TextInput / Select**: ブラウザ標準の振る舞いを `--control-size` と枠で揃えたもの。
- **SegmentedControl**: 排他の選択 (join / tabs の代わり)。選択中は accent の枠と文字。
- **Dialog / Menu / MenuItem**: `<dialog>` と popover。外側のクリックで閉じる。
- **Swatch**: 色データの見本。選択中はフォーカスリングと同じ輪。

状態は hover (薄い灰)、active (やや濃い灰)、disabled (不透明度 0.45)、focus-visible (accent のリング)、pressed (accent-soft)。

## Do's and Don'ts

### Do:

- **Do** 状態 (選択・有効・フォーカス) にだけ accent を使う。
- **Do** アイコンだけのボタンには `IconButton` を使い、操作名をツールチップに入れる。
- **Do** 余白・文字・角丸・色は `--space-*` / `--text-*` / `--radius-*` / `--color-*` から選ぶ。

### Don't:

- **Don't** 塗りつぶしの色付きボタンを並べない。
- **Don't** バッジ・太字・影で強調しない。
- **Don't** 生の `<button>` に装飾を足さない。足りなければ部品に足す。
- **Don't** 背景のぼかしやグラデーションを使わない。
