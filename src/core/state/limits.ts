// 状態の上限値。codec・schema・UI が同じ値を見るので core に 1 か所だけ置く
// (plugins / features から参照できるが、core は plugins を import できないため)
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける

export const BOARD_COUNT_MAX = 2;
export const COLORS_MAX = 8;
// 盤は 9x9 まで。タイルに付く状態の行の長さ (W * H) の上限でもある
export const MARK_CELLS_MAX = 81;
// 辺に付く状態の行の長さの上限。9x9 の格子は横 90 + 縦 90 = 180 本
export const EDGE_KEYS_MAX = 180;
// 得点の絶対値の上限。zigzag varint で 3 byte (199998 < 2^21) に収まり、
// 手でカウントする値としては十分に大きい
export const CUSTOM_POINT_MAX = 99999;
// 得点を持てるチーム数の上限 (チーム数の上限と同じ。ボード数とは無関係)
export const CUSTOM_POINTS_COUNT_MAX = 4;
// URL 上のプラグイン識別子 (tag) の範囲。varint 1 byte に収める
export const PLUGIN_TAG_MIN = 1;
export const PLUGIN_TAG_MAX = 127;
// 盤 1 枚に置けるキャラの数と、キャラが指すアイコンの番号の上限 (varint 2 byte に収める)
export const PIECES_PER_BOARD_MAX = 16;
export const PIECE_ICON_MAX = 16383;
// 外形 mask の幅・高さの範囲 (どちらも盤の大きさと同じ 3..9。codec は 1 byte に 4 bit ずつ入れる)
export const SHAPE_SIZE_MIN = 3;
export const SHAPE_SIZE_MAX = 9;
