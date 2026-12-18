/// <reference types="node" />
// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { fireEvent, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import {
  chooseRadio,
  clickOn,
  closeSettings,
  openApp,
  openSettings,
  pressButton,
  stubBrowserBetweenTests,
} from "#/app/__tests__/domSupport.tsx";
import { gameStatusAtom } from "#/app/status.ts";
import { startExternalPluginLoading } from "#/features/store/externalPlugins.ts";
import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

stubBrowserBetweenTests();

const settings = () => within(document.querySelector<HTMLElement>("dialog[open]")!);

describe("ルールの選択", () => {
  test("盤面が 1 枚のときにビンゴを選ぶと、条件を満たしていない印と「合わせる」が出る", () => {
    openApp();
    openSettings();

    chooseRadio("ビンゴ");

    expect(settings().getByRole("img", { name: ruleMessages.blocked })).toBeDefined();
    expect(settings().getByRole("button", { name: ruleMessages.fit })).toBeDefined();
  });

  test("ルールを選んだだけでは、盤面の枚数や大きさは変わらない", () => {
    const app = openApp();
    const before = app.store.get(gameStatusAtom).core;
    openSettings();

    chooseRadio("ビンゴ");

    const { ruleTag, ...after } = app.store.get(gameStatusAtom).core;
    const { ruleTag: _, ...rest } = before;
    expect(ruleTag).not.toBe(before.ruleTag);
    expect(after).toEqual(rest);
  });

  test("「合わせる」を押すと、足りない条件が直り、止まった印と「合わせる」が消える", () => {
    const app = openApp();
    openSettings();
    chooseRadio("ビンゴ");

    pressButton(ruleMessages.fit);

    expect(app.store.get(gameStatusAtom).core.boardCount).toBe(2);
    expect(settings().queryByRole("img", { name: ruleMessages.blocked })).toBeNull();
    expect(settings().queryByRole("button", { name: ruleMessages.fit })).toBeNull();
  });

  test("「合わせる」で直した設定は、元に戻すボタン 1 回で全部戻る", () => {
    const app = openApp();
    openSettings();
    chooseRadio("ビンゴ");
    const before = app.store.get(gameStatusAtom);

    pressButton(ruleMessages.fit);
    closeSettings();
    pressButton("元に戻す");

    expect(app.store.get(gameStatusAtom)).toEqual(before);
  });

  test("条件を満たしているルールには、止まった印も「合わせる」も出ない", () => {
    openApp((status) => ({ ...status, core: { ...status.core, boardCount: 2 } }));
    openSettings();

    chooseRadio("ビンゴ");

    expect(settings().queryByRole("img", { name: ruleMessages.blocked })).toBeNull();
    expect(settings().queryByRole("button", { name: ruleMessages.fit })).toBeNull();
  });
});

describe("色の持ち主", () => {
  test("色の持ち主の選択肢を変えると、その色の持ち主がチームに変わる", () => {
    const app = openApp();
    openSettings();
    const owners = settings().getAllByRole("combobox", { name: settingsMessages.markers.owner });
    const before = app.store.get(gameStatusAtom).core.palette.map(({ owner }) => owner);

    fireEvent.change(owners[1]!, { target: { value: "2" } });

    expect(app.store.get(gameStatusAtom).core.palette.map(({ owner }) => owner)).toEqual([
      before[0],
      2,
      before[2],
    ]);
    expect((owners[1] as HTMLSelectElement).value).toBe("2");
  });

  test("色の持ち主を変えると、元に戻すで前の持ち主に戻る", () => {
    const app = openApp();
    const before = app.store.get(gameStatusAtom).core.palette[0]!.owner;
    openSettings();
    fireEvent.change(
      settings().getAllByRole("combobox", { name: settingsMessages.markers.owner })[0]!,
      {
        target: { value: String(before + 1) },
      },
    );
    closeSettings();

    pressButton("元に戻す");

    expect(app.store.get(gameStatusAtom).core.palette[0]?.owner).toBe(before);
  });
});

describe("外部プラグイン", () => {
  const exampleBytes = new Uint8Array(
    readFileSync(join(import.meta.dirname, "../../../public/plugins/example.wasm")),
  );
  const stops: (() => void)[] = [];

  afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    vi.unstubAllGlobals();
  });

  const serving = (files: Readonly<Record<string, Uint8Array>>) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const bytes = files[new URL(url).pathname.slice(1)];
        return bytes === undefined
          ? { ok: false, status: 404 }
          : { ok: true, status: 200, arrayBuffer: async () => bytes.slice().buffer };
      }),
    );
  };

  const registerUrl = (app: ReturnType<typeof openApp>, url: string) => {
    stops.push(startExternalPluginLoading(app.store));
    openSettings();
    fireEvent.change(
      settings().getByRole("textbox", { name: settingsMessages.externalPlugin.url }),
      {
        target: { value: url },
      },
    );
    fireEvent.click(settings().getByRole("button", { name: "追加" }));
  };

  test("見本の wasm の URL を登録すると、読み込み済みの状態が出て、機能の一覧に現れる", async () => {
    serving({ "plugins/example.wasm": exampleBytes });
    const app = openApp();

    registerUrl(app, "plugins/example.wasm");

    await waitFor(() =>
      expect(settings().getByRole("img", { name: "読み込み済み" })).toBeDefined(),
    );
    expect(settings().getByRole("button", { name: "チェック" })).toBeDefined();
  });

  test("取得できない URL を登録すると、失敗した理由が状態に出る", async () => {
    serving({});
    const app = openApp();

    registerUrl(app, "missing.wasm");

    await waitFor(() => expect(settings().getByRole("img", { name: "HTTP 404" })).toBeDefined());
  });

  test("wasm として読めないデータを登録すると、失敗が状態に出る", async () => {
    serving({ "broken.wasm": Uint8Array.from([1, 2, 3]) });
    const app = openApp();

    registerUrl(app, "broken.wasm");

    await waitFor(() => {
      const status = settings()
        .getAllByRole("img")
        .find((el) => el.dataset.status === "error");
      expect(status).toBeDefined();
    });
  });

  test("登録した URL を削除すると、一覧から消える", async () => {
    serving({ "plugins/example.wasm": exampleBytes });
    const app = openApp();
    registerUrl(app, "plugins/example.wasm");
    await waitFor(() =>
      expect(settings().getByRole("img", { name: "読み込み済み" })).toBeDefined(),
    );

    const row = settings().getByText("plugins/example.wasm").closest("li")!;

    fireEvent.click(within(row).getByRole("button", { name: "削除" }));

    expect(settings().queryByText("plugins/example.wasm")).toBeNull();
  });

  test("有効にした外部プラグインの道具でマスを押すと、マスに輪が出る", async () => {
    serving({ "plugins/example.wasm": exampleBytes });
    const app = openApp();
    registerUrl(app, "plugins/example.wasm");
    await waitFor(() =>
      expect(settings().getByRole("img", { name: "読み込み済み" })).toBeDefined(),
    );
    pressButton("チェック");
    closeSettings();
    pressButton("チェック");

    clickOn(app.tile(0, 24));

    expect(app.tile(0, 24).hasAttribute("data-ringed")).toBe(true);
  });
});
