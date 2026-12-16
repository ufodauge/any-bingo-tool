# WebAssembly plugin ABI v2

A wasm plugin implements the same contract as a built-in plugin (`packages/contract`). Every value that crosses the boundary is encoded with the codecs declared in `packages/contract` (the binary formats below name those codecs). v1 is not supported.

## Sandbox

- The module must have no imports. It is instantiated with `{}`; a module with any import is rejected.
- The URL is added in the settings. The shared state lives in the URL section of the plugin's tag (opaque bytes, at most `state.capacity` bytes). The local state lives on the device (opaque bytes).

## Exports

| export        | type                                    | meaning                                                                                                                |
| ------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `memory`      | memory                                  | linear memory                                                                                                          |
| `abi_version` | `() -> i32`                             | must be `2`                                                                                                            |
| `io_ptr`      | `() -> i32`                             | address of the exchange buffer                                                                                         |
| `io_capacity` | `() -> i32`                             | size of the exchange buffer in bytes, 1024..1048576                                                                    |
| `manifest`    | `() -> i32`                             | writes the manifest into the exchange buffer, returns its length                                                       |
| `call`        | `(entry: i32, request_len: i32) -> i32` | reads a request from `io[0..request_len)`, writes a response at `io[0..)`, returns its length, or `-1` for "no result" |

A trap, a length outside `0..io_capacity`, or a response that does not decode is logged and treated as "no result".

## Manifest (`wireManifestCodec`)

- `id`: UTF-8, unique among plugins
- `tag`: 64..127
- `label`: UTF-8, 1..64 bytes
- `icon`: one of `ICON_NAMES` (`packages/contract/src/icon.ts`)
- `slot`: none or `rule` (a wasm plugin cannot be a layout)
- `enabledByDefault`, `conditions` (`Condition`)
- `state`: none, or `{ lifetime, capacity (0..4096) }`
- `local`: none, or `{ persistence }`
- `consumes`: port ids
- `layer`: none or one of `DECORATION_LAYERS`
- `entries`: the entry numbers the plugin implements
- `tools`: `{ id, label, icon, primary, listensTo, onlyWhenOwnSlotActive }`
- `settingsGroup`: none, `grid` or `marker` (needed when entry 11 is implemented)

## Request prefix: the context (`wireContextCodec`)

Every request starts with the context of the call:

- `state`: the shared state bytes (empty when the plugin has none)
- `local`: the local state bytes
- `ports`: for each engine port (`board`, `teams`, `icons`) and each consumed port, `{ id, query }`, where `query` is the port's `query` codec encoding

Intents and gesture memos are opaque bytes chosen by the plugin.

## Entries

| entry | name                | request after the context  | response             |
| ----- | ------------------- | -------------------------- | -------------------- |
| 1     | `decorate_tile`     | `TileRef`                  | `TileDecoration`     |
| 2     | `decorate_edge`     | board index, edge id       | `EdgeDecoration`     |
| 3     | `tool_click`        | tool index, `Target`       | ops                  |
| 4     | `tool_press`        | tool index, `Target`       | ops, memo            |
| 5     | `tool_enter`        | tool index, `Target`, memo | ops, memo            |
| 6     | `tool_release`      | tool index, `Target`, memo | ops                  |
| 7     | `tool_options`      | tool index                 | view nodes           |
| 8     | `view_board_header` | board index                | view nodes           |
| 9     | `view_team_column`  | team index                 | view nodes           |
| 10    | `view_cell_menu`    | `TileRef`                  | menu section or none |
| 11    | `view_settings`     | none                       | view nodes           |
| 12    | `view_prompt`       | none                       | prompt or none       |
| 13    | `handle_intent`     | intent, `InputValue`       | ops                  |
| 14    | `judge`             | command envelope           | `Verdict`            |
| 15    | `react`             | command envelopes          | ops                  |

Ops (`wireOpCodec`): `set-state { bytes }`, `set-local { bytes }`, `command { port id, command }`, where `command` is the port's `command` codec encoding. A command envelope is `{ port id, command, origin plugin id }`.

## Example

`wasm-plugins/example` is a MoonBit project (tag 64, state = bitset over `board * 128 + key`, ring palette 1 for marked tiles, label `チェック`).

- `pnpm plugin:build` runs `moon build --target wasm --release` and copies the result to `public/plugins/example.wasm`, which is committed. CI does not build it.
- `pnpm plugin:test` runs `moon test --target wasm`.
- The `wasm` target (linear memory), not `wasm-gc`, is required. The exports and `memory` are listed in `src/moon.pkg` (`link.wasm.exports`, `export-memory-name`).
- Use no `println` or other host call: the module must have no imports.
