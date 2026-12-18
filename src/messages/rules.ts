import { settingsMessages } from "#/messages/settings.ts";

const quoted = (name: string): string => `「${name}」`;

export const ruleMessages = {
  label: "ルール",
  none: "なし",
  unusedByRule: "ルールが使わない機能",
  blocked: "条件を満たしていない",
  missingProvider: "対応する外部の機能",
  loadMissingProvider: "対応する外部の機能を読み込む",
  turnOn: (name: string) => `${quoted(name)}をオン`,
  conditions: {
    boardCount: (count: number) => `盤面を ${count} 枚にする`,
    boardSize: (sizes: readonly number[]) =>
      sizes.length === 1
        ? `マス目を ${sizes[0]} にする`
        : `マス目を ${sizes.join(" / ")} のどれかにする`,
    boardSizeAtLeast: (min: number) => `マス目を ${min} 以上にする`,
    unitCells: `${settingsMessages.layoutMode.label}を${quoted(settingsMessages.layoutMode.normal)}にする`,
    teamCount: (count: number) => `チームを ${count} つにする`,
    perBoardSeed: `${quoted(settingsMessages.seedScope)}をオン`,
    emptyContents: `${quoted(settingsMessages.emptyContents)}をオン`,
  },
} as const;
