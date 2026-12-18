import { describe, expect, test } from "vite-plus/test";

import { BASE_MANIFEST, fakeModule, moduleWithImport } from "#/__tests__/fakeModule.ts";
import { loadWasmPlugin, type WasmPluginErrorCode } from "#/load.ts";

const failureOf = async (
  bytes: Uint8Array,
  usedTags: ReadonlySet<number> = new Set(),
): Promise<WasmPluginErrorCode | undefined> => {
  const loaded = await loadWasmPlugin(bytes, { usedTags });
  return loaded.ok ? undefined : loaded.error.code;
};

describe("読み込みの検証", () => {
  test("正しいモジュールは読み込める", async () => {
    expect(await failureOf(fakeModule({ manifest: BASE_MANIFEST }))).toBeUndefined();
  });

  test("ハンドアウトの entry (17) を宣言したモジュールは読み込める", async () => {
    const manifest = { ...BASE_MANIFEST, entries: [1, 17] };
    expect(await failureOf(fakeModule({ manifest }))).toBeUndefined();
  });

  test("状態の entry (18・19) は、状態があり、2 つ揃っているときだけ読み込める", async () => {
    const state = { lifetime: "round" as const, capacity: 32 };
    const paired = { ...BASE_MANIFEST, state, entries: [18, 19] };
    expect(await failureOf(fakeModule({ manifest: paired }))).toBeUndefined();
    const single = { ...BASE_MANIFEST, state, entries: [18] };
    expect(await failureOf(fakeModule({ manifest: single }))).toBe("manifest");
    const stateless = { ...BASE_MANIFEST, entries: [18, 19] };
    expect(await failureOf(fakeModule({ manifest: stateless }))).toBe("manifest");
  });

  test("wasm でないバイト列は compile で失敗する", async () => {
    expect(await failureOf(Uint8Array.of(1, 2, 3))).toBe("compile");
  });

  test("import があるモジュールは拒む", async () => {
    expect(await failureOf(moduleWithImport())).toBe("has-imports");
  });

  test("abi_version が 2 でないモジュールは拒む", async () => {
    expect(await failureOf(fakeModule({ manifest: BASE_MANIFEST, abiVersion: 1 }))).toBe(
      "abi-version",
    );
  });

  test("io_capacity が範囲外のモジュールは拒む", async () => {
    expect(await failureOf(fakeModule({ manifest: BASE_MANIFEST, ioCapacity: 512 }))).toBe(
      "capacity",
    );
  });

  test("tag が外部の範囲を外れるモジュールは拒む", async () => {
    expect(await failureOf(fakeModule({ manifest: { ...BASE_MANIFEST, tag: 63 } }))).toBe(
      "tag-range",
    );
    expect(await failureOf(fakeModule({ manifest: { ...BASE_MANIFEST, tag: 128 } }))).toBe(
      "tag-range",
    );
  });

  test("使用中の tag と重なるモジュールは拒む", async () => {
    expect(await failureOf(fakeModule({ manifest: BASE_MANIFEST }), new Set([70]))).toBe(
      "tag-collision",
    );
  });

  test("状態の容量が上限を超えるモジュールは拒む", async () => {
    const manifest = {
      ...BASE_MANIFEST,
      state: { lifetime: "round" as const, capacity: 4097 },
    };
    expect(await failureOf(fakeModule({ manifest }))).toBe("capacity");
  });

  test("実装していない entry を道具が扱うと宣言するモジュールは拒む", async () => {
    const manifest = {
      ...BASE_MANIFEST,
      tools: [
        {
          id: "t",
          label: "t",
          icon: "check" as const,
          primary: undefined,
          listensTo: ["tile" as const],
          onlyWhenOwnSlotActive: undefined,
          defaultWhenOwnSlotActive: undefined,
          handles: ["click" as const],
        },
      ],
    };
    expect(await failureOf(fakeModule({ manifest }))).toBe("manifest");
  });

  test("知らないポートを使うと宣言するモジュールは拒む", async () => {
    expect(
      await failureOf(fakeModule({ manifest: { ...BASE_MANIFEST, consumes: ["nope"] } })),
    ).toBe("manifest");
  });
});
