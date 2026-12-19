---
name: any-bingo-tool
description: 配信向けビンゴ盤の操作画面。盤面が主役で、UI は静かな道具。
colors:
  ground: "oklch(100% 0 0)"
  ground-dark: "oklch(21% 0.01 250)"
  text: "oklch(22% 0.01 250)"
  text-muted: "oklch(45% 0.01 250)"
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
    backgroundColor: "{colors.ground}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    height: "2rem"
    padding: "0 0.75rem"
  button-pressed:
    textColor: "{colors.accent}"
motion:
  fast: "100ms"
  base: "150ms"
  slow: "250ms"
---

# Design System: any-bingo-tool

## Overview

**Creative North Star: "道具箱の工具"**

盤面を扱うための工具が、盤面の外に並んでいる。どの工具も同じ形で、使うときだけ色が付く。地は白一色で、面の区切りは枠線ではなく、やわらかい影で作る。UI は配信の観客には見えない前提で、主催者が迷わず触れることを優先する。

システムの色はほぼ中立色だけで、青 (accent) は「選択中・有効・フォーカス」の状態にだけ使う。赤 (danger) は取り返しのつかない操作にだけ使う。盤面の塗りの色はユーザーのデータで、トークンではない。

**Key Characteristics:**

- 中立色 + 状態のための 1 色
- 地は 1 色 (ライトは白、ダークは 1 つの暗い色)。区切りは影の段階で作り、色付きの枠線は使わない
- 操作はアイコンだけで見せ、名前はツールチップに入れる
- 動きは短く、状態が変わるときだけ
- 1 つの文字ファミリー、4 段階の大きさ、太字は見出しだけ
- 部品は少数で、画面ごとの装飾を持たない

## Colors

中立色は青みのある灰色 (色相 250、彩度 0.01 前後)。ライトとダークは `light-dark()` で切り替え、`prefers-color-scheme` に従う。設定で `data-theme="light" | "dark"` を付けると固定できる。

### Neutral

- **ground (bg / surface / raised / field)**: すべて同じ地。ライトは白、ダークは 1 つの暗い色。面の違いは地の色ではなく影で見せる。
- **border-strong**: 入力欄・チェック・色見本のふち。操作の手がかりなので、地に対して見分けられる強さ (3:1 を目安) を保つ。
- **border**: 区切り線 (Divider など)。部品を囲うためには使わない。
- **text / text-muted**: 本文 / 補助。

### Accent

- **accent / accent-soft / accent-text**: 選択中・有効・フォーカスリング。塗りは `accent-soft` (薄い色味) で、濃い塗りは使わない。

### Danger

- **danger / danger-soft**: 削除などの危険操作の文字。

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

盤面 (左または上) とチーム一覧 (右または下) の 2 領域を、コンテナクエリの向きで切り替える。上にツールバーが 1 本。ツールバーとチーム一覧は、地から `--space-2` 離した角丸 (`--radius-lg`) の島にする。盤面は地に直接置く。パネルを開閉するボタンは、パネルの中ではなく、画面の端のアクティビティバー (横長では右端の縦の列、縦長では下端の横の列) に並べる。パネルが増えたら、ここにボタンを足す。余白は `--space-*` の段階 (4px 基準の 0.25 / 0.5 / 0.75 / 1 / 1.5 / 2rem) だけ。関連するものは詰め (`--space-1`〜`--space-2`)、区画の間は広く (`--space-4` 以上)。

配置は CSS の関係で宣言する (grid の同じ領域・`place-self`・`gap`・`translate`・anchor positioning)。

## Elevation & Depth

地は白一色なので、面の区切りは影で作る。影は 3 段階で、ライトとダークで別の値を持つ。ダークでは影が見えにくいため、地より明るい薄い縁 (`--shadow-edge`) で補う。

**Shadow Vocabulary:**

- `--shadow-rest`: 置かれた面 (ボタン・セグメントの枠)。縁 1px と弱い影。休んでいる面はこれだけ。
- `--shadow-raised`: 少し浮く面 (ツールチップ)。
- `--shadow-overlay`: 重なる面 (ダイアログ・メニュー・ポップオーバー)。

**The Island Rule.** 浮いて見せたいときは、影を強めず、隣との間を空けて島にする。

**The Quiet Shadow Rule.** 全部に強い影を付けない。休んでいる面は rest、重なるものだけ overlay。選択中の状態は影ではなく accent の色で表す。quiet なボタンは影を持たない。

## Motion

時間は `--duration-fast` (100ms)・`--duration-base` (150ms)・`--duration-slow` (250ms)、イージングは `--ease-out`・`--ease-in-out`・`--ease-spring` だけを使う。`prefers-reduced-motion` では止まる。

- 出入りは `@starting-style` と `transition-behavior: allow-discrete` (`display`・`overlay`)。ダイアログは透明度・拡大・わずかな上昇とスクリムのフェード。popover は `base.css` の `:where([popover])` が既定で同じ動きを与える。
- ツールチップは要素の上に出す (下はポインタで隠れるため。上に余地がなければ下)。`--delay-tooltip` (400ms) 遅れて出て、すぐ消える。
- `Disclosure` は `::details-content` の高さと透明度、シェブロンの回転で開閉する (`interpolate-size: allow-keywords`)。
- 押されている状態 (`IconToggle`・`SegmentedControl` の選択) は、accent の薄い塗りが中央から広がって表し、外すと縮む (`--pressed-fill`)。
- `Swatch` の選択の輪、`Button` の押下は状態の変化に合わせて動く。
- 盤面の操作は遅らせない。動きで注目を取らない。

## Shapes

角丸は `--radius-sm` (部品内の小さな面)、`--radius-md` (ボタン・入力・メニュー)、`--radius-lg` (ダイアログ)、`--radius-full` (色見本)。入力欄・チェック・色見本だけ `--border-strong` のふちを持つ。それ以外は枠線でなく影で囲む。

## Components

部品は `src/core/ui/` にあり、画面側は部品だけを使う。

- **Button** (default / primary / quiet / danger): primary は 1 つの面に 1 つだけの主の操作で、アイコンと文字のラベルを見せ、`--color-primary` (本文色) の塗りと反転した文字で、流れの最後に置く。default は rest の影、quiet は影なし、danger は赤い文字。`pressed` の間は accent の文字と薄い塗り。
- **IconButton / IconToggle**: アイコンだけの正方形ボタン。名前はツールチップと `aria-label`。`IconToggle` は `aria-pressed` を持つ。アイコンは操作ごとに別のものを選ぶ。
- **IconLabel / IconField**: アイコンだけのラベル (名前はツールチップ) と、それを前に付けた入力欄。
- **Disclosure**: `<details>` の畳める節。summary はアイコンと短い見出しとシェブロン。既定で閉じる。普段触らない設定を入れる。
- **Checkbox / Slider / TextInput / Select**: ブラウザ標準の振る舞いを `--control-size` で揃えたもの。ふちは `--border-strong`。
- **SegmentedControl**: 排他の選択。選択肢はアイコンだけでもよい (名前はツールチップ)。選択中は accent の文字と薄い塗り。
- **Dialog**: `<dialog>`。マスのメニューなどの popover も同じ overlay の影。overlay の影。外側のクリックで閉じる。
- **Swatch**: 色データの見本。選択中は accent の輪。

状態は hover (薄い灰)、active (やや濃い灰・少し縮む)、focus-visible (accent のリング)、選ばれている・押されている、選べない、の 5 つ。次の 2 つは、明度や透明度だけに頼らず、2 つ以上の手がかりを重ねる。

- **選ばれている** (`aria-pressed`・選択中のセグメント・色見本・設定の格子): accent の文字 + `--color-accent-soft` の地の塗り。色見本は accent の輪と少し大きい形。全部品で同じ見た目。
- **選べない** (`disabled`・オフの項目): 一般的な無効の見た目。地を `--color-disabled-surface` (ライトは薄い灰、ダークは暗い灰) にし、不透明度 0.45 + 影を消して平らにする + 色を抜く (`--filter-disabled`)。模様は使わない。「押されていて選べない」は、灰色の地の上に塗りと下端の線が残る。

## Tile Marks

盤面のマスの印は、`TileView.module.css` が `data-marks`・`data-press`・`data-prompt` で表す。塗りの色 (ユーザーのデータ) には触れず、輪郭と、塗りの上に重ねる模様 (`::before`) だけで表す。色は意味ごとに、形の手がかりと組にする。

- **highlight**: 太い accent の実線の輪。
- **prompt** (選ぶ対象として聞かれている): accent の輪 + accent-soft の薄い塗り。
- **candidate**: 細い破線の輪 (文字色)。
- **draft**: 太い破線の輪 + 点の模様 (`--pattern-dots`)。置く前の仮の状態。下書きのマスに予告の色 (`preview`) があるときは、塗りより弱い薄い色の面を下に敷く。
- **idle**: 不透明度 `--opacity-idle`。今は盤面を押す段ではないことを示し、目を段の帯に向ける。
- **discouraged** / 先読みの hint: 不透明度 0.7 だけ。選べるが勧めない、静かな手がかり。
- **unavailable** / 先読みの block: 塗りの上に `--color-disabled-surface` を 8 割重ねて地を灰色に寄せ (塗られたマスは塗りの色が灰色に寄る)、中身は色を抜いて不透明度 0.45 にする。選べない。block は `not-allowed` のカーソルも持つ。斜線は使わない。
- **obstacle**: 交差した斜線 (`--pattern-cross`)。不透明度は変えない。
- **invincible**: 二重線の輪 (`double`)。

点・交差線の模様と輪郭の色は `--color-ink-faint` と `--color-text` で、どの塗りの上でも読める。

## Guide Band

ルールが選ばれているとき、盤面の上に 1 つだけ帯 (`steps`) が出る。帯は、押せない進み具合 (左) と、今押せる操作 (右端) の 2 つに分ける。

- **進み具合**: 小さい印を細い線でつなぐ。地・影・ホバー・押せるカーソルを持たず、ボタンに見えない。済んだ段は薄い灰の円、これからの段は破線の円、今の段はチームの色 (色がなければ accent) の輪と、大きい印で示す。置く数は丸 (チームの色) で見せる。名前 (その段ですること 1 行) はツールチップに入れる。強調の予算の 1 つ目は、この今の段が使う。
- **操作**: 今押せるものだけを、ほかの場所と同じ `IconButton` で置く。勝者の選択は 2 チームのボタンを同じ強さで並べる。確定は、置ける数を使い切るまでは目立たず、使い切ると目立つ。
- 帯の右端には、ルールの説明 (ハンドアウト) を開閉するボタン (本のアイコン) を置く。開くと、盤面の横 (縦長では下) の島のパネルに説明が出る。盤面は覆わず、開いたまま進められる。パネルから印刷でき、印刷では説明だけが出る (`data-print-area`)。説明の文章はこのパネルの中だけに置く。
- アイコンは重ねない。段の印は区切りの点・置く印・旗などで、押せるボタンの王冠とチェックは操作の側だけが持つ。

## Do's and Don'ts

### Do:

- **Do** 状態 (選択・有効・フォーカス) にだけ accent を使う。
- **Do** 配信の本番中に主催者が触らない設定は `Disclosure` で畳む。本番中に触るものだけを開いて置く。
- **Do** アイコンだけのボタンには `IconButton` を使い、操作名をツールチップに入れる。
- **Do** 余白・文字・角丸・色は `--space-*` / `--text-*` / `--radius-*` / `--color-*` から選ぶ。

### Don't:

- **Don't** 塗りつぶしの色付きボタンを並べない。
- **Don't** バッジ・太字・強い影で強調しない。色付きの枠線で囲まない。
- **Don't** 生の `<button>` に装飾を足さない。足りなければ部品に足す。
- **Don't** 背景のぼかしやグラデーションを使わない。
