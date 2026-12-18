export const BOARD_COUNT_MAX = 2;
export const COLORS_MAX = 8;
export const MARK_CELLS_MAX = 81;
export const EDGE_KEYS_MAX = 180;
// zigzag varint で 3 byte (199998 < 2^21) に収まる
export const CUSTOM_POINT_MAX = 99999;
export const CUSTOM_POINTS_COUNT_MAX = 4;
// varint 1 byte に収める
export const PLUGIN_TAG_MIN = 1;
export const PLUGIN_TAG_MAX = 127;
export const EXTERNAL_PLUGIN_TAG_MIN = 64;
export const EXTERNAL_PLUGIN_STATE_MAX = 4096;
export const EXTERNAL_PLUGIN_LABEL_MAX = 64;
export const PIECES_PER_BOARD_MAX = 16;
// varint 2 byte に収める
export const PIECE_ICON_MAX = 16383;
export const PIECE_LABEL_BYTES_MAX = 64;
// codec は 1 byte に 4 bit ずつ入れる
export const SHAPE_SIZE_MIN = 3;
export const SHAPE_SIZE_MAX = 9;
export const TEAM_COUNT_MAX = 8;
