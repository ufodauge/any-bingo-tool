# WebAssembly plugin ABI v2

A wasm plugin implements the same contract as a built-in plugin (`packages/contract`). Every value that crosses the boundary is encoded with the codecs declared in `packages/contract/src/wire/` (the formats below name those codecs); the host is `packages/wasm-host`. v1 is not supported.

## Sandbox

- The module must have no imports. It is instantiated with `{}`; a module with any import is rejected.
- The URL is added in the settings. The shared state lives in the URL section of the plugin's tag (opaque bytes, at most `state.capacity` bytes). The local state lives on the device (opaque bytes, at most 4096; the host keeps it as a JSON array of byte values).
- The plugin keeps no state of its own between calls: everything it needs is in the request, and everything it changes is returned as ops.

## Value encodings

The codecs are the ones in `packages/contract/src/codec/codec.ts`.

| form                    | encoding                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `uint({ min, max })`    | LEB128 varint of `value - min`                                                                                                   |
| `int`                   | LEB128 varint of the zigzag value (`n >= 0 ? 2n : -2n - 1`)                                                                      |
| `bool`                  | one byte, 0 or 1                                                                                                                 |
| flag (`true` or absent) | one byte, 0 or 1                                                                                                                 |
| `optional(T)`           | one byte 0 (absent) or 1 followed by `T`                                                                                         |
| `list(T)`               | varint count, then the items                                                                                                     |
| `sizedBytes` / `utf8`   | varint length, then the bytes (UTF-8 for strings)                                                                                |
| `struct`                | the fields in the declared order, no padding                                                                                     |
| `union`                 | one byte (the index of the kind in the declared order), then the fields of that kind                                             |
| enum (`enumOf`)         | one byte, the index in the declared order; new values are only ever appended                                                     |
| icon name               | a UTF-8 string, one of `ICON_NAMES` (by name, so adding icons never shifts the format)                                           |
| `ColorRef`              | union `palette { number: uint(min 1, max 8) }` (wire value = number - 1), `token { token }`                                      |
| `TileRef`               | `boardIndex`, `tile { key, x, y, width, height }`, `tileIndex` (`width`, `height` have min 1)                                    |
| `Target`                | union `tile { boardIndex, key }`, `edge { boardIndex, edge }`, `unit { boardIndex, unit }`, `badge { boardIndex, key, badgeId }` |

## Exports

| export        | type                                    | meaning                                                                                                                |
| ------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `memory`      | memory                                  | linear memory                                                                                                          |
| `abi_version` | `() -> i32`                             | must be `2`                                                                                                            |
| `io_ptr`      | `() -> i32`                             | address of the exchange buffer (the whole buffer lies inside `memory`)                                                 |
| `io_capacity` | `() -> i32`                             | size of the exchange buffer in bytes, 1024..1048576                                                                    |
| `manifest`    | `() -> i32`                             | writes the manifest into the exchange buffer, returns its length                                                       |
| `call`        | `(entry: i32, request_len: i32) -> i32` | reads a request from `io[0..request_len)`, writes a response at `io[0..)`, returns its length, or `-1` for "no result" |

The response overwrites the request, so read everything you need before writing.

## Failures and halting

Loading is rejected with one of the `WasmPluginError` codes: `compile`, `has-imports`, `missing-export`, `abi-version`, `capacity` (`io_capacity` or `state.capacity` out of range), `memory` (the buffer is outside the memory), `manifest` (does not decode, or is inconsistent: an unknown or repeated entry, an unknown consumed port, a repeated tool id, a tool that handles a gesture whose entry is not listed, entry 11 without `settingsGroup`), `tag-range` (not 64..127), `tag-collision`.

After loading, these are treated as "no result" for that call **and halt the plugin** (no further call is made; the neutral result is returned: no decoration, no ops, no nodes, `allow`):

- a trap,
- a returned length outside `0..io_capacity` (other than `-1`),
- a response that does not decode (or has trailing bytes),
- a request that does not fit in `io_capacity`,
- a `set-state` larger than `state.capacity`, a `set-state` / `set-local` for a plugin without that state, a `command` for a port that is neither an engine port nor consumed by the plugin, or whose command does not decode.

`-1` alone does not halt. The host exports `wasmPluginHealthOf(definition)` (`{ kind: "running" }` or `{ kind: "halted", reason }`) and `watchWasmPluginHealth(definition, listener)` from `packages/wasm-host/src/health.ts`, so the app can show that a plugin stopped. A halt is also logged with `console.error`.

## Manifest (`wireManifestCodec`)

Fields in order:

- `id`: UTF-8, unique among plugins, non-empty
- `tag`: varint; the host requires 64..127 and not used by another plugin
- `label`: UTF-8, 1..64 bytes
- `icon`: icon name
- `slot`: none or `rule` (a wasm plugin cannot be a layout)
- `enabledByDefault`: flag
- `conditions`: list of `Condition` (union by kind: `board-count { equals: 1 | 2 }`, `board-size { oneOf }`, `board-size-at-least { min }`, `unit-cells`, `team-count { equals }`, `per-board-seed`, `empty-contents`)
- `state`: none, or `{ lifetime: round | tiles | lattice | persistent, capacity }` (capacity 0..4096)
- `local`: none, or `{ persistence: device | session }`
- `consumes`: port ids (the host knows `tile-color`; more ports can be given to `loadWasmPlugin` as `options.ports`)
- `layer`: none or one of `DECORATION_LAYERS` (`paint`, `content`, `cover`, `mark`)
- `entries`: the entry numbers the plugin implements (varints, 1..20)
- `tools`: list of `{ id, label, icon, primary, listensTo, onlyWhenOwnSlotActive, defaultWhenOwnSlotActive, handles }` (`defaultWhenOwnSlotActive` makes the tool the default tool while the plugin's own slot is chosen; a tool the user picks wins over it); `handles` lists which gestures the tool has (`options` = entry 7, `click` = 3, `press` = 4, `enter` = 5, `release` = 6, `grabbable` = 20 (returns whether the target can be grabbed: the host shows the grab cursor on it); each needs its entry in `entries`). A tool that does not list a gesture does not get it, so a `click` tool and a `press` tool can live in one plugin.
- `settingsGroup`: none, `grid` or `marker` (needed when entry 11 is implemented)

## Request prefix: the context (`wireContextCodec`)

Every request starts with the context of the call (the request is the context followed by the entry's request):

- `state`: the shared state bytes (empty when the plugin has none, or has not written yet)
- `local`: the local state bytes
- `ports`: for each engine port (`board`, `teams`, `icons`, `occupancy`) and each consumed port that can be read, `{ id, query }`, where `query` is the bytes of the port's `query` codec (`packages/contract/src/ports/`). A consumed port without a provider is left out.

Intents and gesture memos are opaque bytes chosen by the plugin (intent at most 256 bytes, memo at most 1024).

## Entries (`WIRE_ENTRIES`)

| entry | name                | request after the context       | response                |
| ----- | ------------------- | ------------------------------- | ----------------------- |
| 1     | `decorate_tile`     | `TileRef`                       | `TileDecoration`        |
| 2     | `decorate_edge`     | `{ boardIndex, edge }`          | `EdgeDecoration`        |
| 3     | `tool_click`        | `{ tool, target }`              | ops                     |
| 4     | `tool_press`        | `{ tool, target }`              | `{ ops, memo }`         |
| 5     | `tool_enter`        | `{ tool, target, memo }`        | `{ ops, memo }`         |
| 6     | `tool_release`      | `{ tool, target, memo }`        | ops                     |
| 7     | `tool_options`      | `{ tool }`                      | view nodes              |
| 8     | `view_board_header` | `{ boardIndex }`                | view nodes              |
| 9     | `view_team_column`  | `{ teamIndex }`                 | view nodes              |
| 10    | `view_cell_menu`    | `TileRef`                       | `optional(MenuSection)` |
| 11    | `view_settings`     | none                            | view nodes              |
| 12    | `view_prompt`       | none                            | `optional(Prompt)`      |
| 13    | `handle_intent`     | `{ intent, input: InputValue }` | ops                     |
| 14    | `judge`             | command envelope                | `Verdict`               |
| 15    | `react`             | list of command envelopes       | ops                     |
| 16    | `view_guide`        | none                            | view nodes              |
| 17    | `view_handout`      | none                            | list of document blocks |
| 18    | `state_occupies`    | `{ boardIndex, key }`           | `bool`                  |
| 19    | `state_relocate`    | `{ boardIndex, from, to }`      | the new state (bytes)   |
| 20    | `tool_grabbable`    | `{ tool, target }`              | `bool`                  |

`tool` is the index in `manifest.tools`. `TileDecoration` is `{ background: optional(ColorRef), ring: optional(ColorRef), content: optional(TileContent), badges, marks, preview: optional(ColorRef), hidesBadgeText: flag }` (`preview` is the colour announced for a drafted tile, drawn weaker than a fill; `marks` also has `idle`, appended last; `hidesBadgeText` is appended last, and when any plugin sets it the host does not draw the text of the badges of that tile) (a `Badge` is `{ id, resource: optional(icon), ring: optional(ColorRef), text: optional(utf8, at most 64 bytes) }`, where `text` is a short line drawn small under the badge) (`TileContent` is `resource { index }`, `concealed { label }` or `none`). `EdgeDecoration` is `{ color: optional(ColorRef) }`. A plugin with nothing to say returns `-1`. `Verdict` is `allow` or `deny { strength: block | hint }`. View nodes, `MenuSection`, `Prompt` and `InputValue` are in `packages/contract/src/wire/view.ts` (a node is a union by kind in the order of the codec, new kinds only appended: `text-field` is last, after `steps`; the `intent` fields are the plugin's own intent bytes). Entry 16 returns the plugin's band of steps, which the host shows only while the plugin is the chosen rule. A `text-field` node is `{ label, value: utf8, intent }`; it sends the committed value only: the host sends the text as an `InputValue` `text` when the field loses focus or Enter is pressed, and only if it differs from `value`. A `steps` node is `{ label, current, steps: [{ icon, label, tint, quotas: [{ tint, total, left }] }], actions }`: `steps` are marks of progress that cannot be pressed (`label` is the one-line tooltip of what to do in the step), and `actions` are the nodes that can be pressed now, placed at the right end of the band. A `button` has an extra `hotkey` (`enter`); the host binds the key to the button while it is shown. Entry 17 returns the plugin's handout (an explanation for the game master), shown only while the plugin is the chosen rule, in a side panel that can be printed. A document block (`packages/contract/src/wire/doc.ts`) is a union by kind: `heading { level: 1 | 2, text, icon: optional(icon) }`, `paragraph { text }`, `list { ordered, items: [{ text, icon, tint }], current: optional(uint) }` (the item at `current` is emphasised; an item's icon is the same icon as the step of the band it describes), `table { header: [text], rows: [[cell]] }` (a cell is `text { text }` or `diagram { diagram }`) and `diagram { diagram }`. A diagram is `{ label, columns, cells, tint }`, where `cells` is row by row and each cell is `filled`, `vacant` or `any` (the same meanings as a pattern of shapes). A text is at most 1024 bytes, a document at most 128 blocks.

Entries 18 and 19 come as a pair and need a `state`: together they declare that the plugin's state is bound to tiles (`tileBound` in the contract). Entry 18 says whether the state occupies the tile (the request context carries the state but no ports). Entry 19 returns the state after the whole tile `from` moves to `to` (the host calls it only when `from` is occupied by some state and `to` by none, on a board whose tiles are all 1x1). The `occupancy` port's query is `{ boards: [bytes] }`, one byte per tile key, 1 when some active state occupies the tile; the host computes it from entry 18 and the built-in states. The `board` port's query has `contents: seeded | empty` after `perBoardSeed`.

Ops (`wireOpCodec`): `set-state { bytes }`, `set-local { bytes }`, `command { port id, command }`, `relocate-tile { boardIndex, from, to }` (the host moves the tile in every active tile-bound state, or does nothing if `from` is not occupied or `to` is), where `command` is a length-prefixed block of bytes holding the port's `command` codec encoding. A command envelope is `{ port id, command, origin plugin id }` with the same length-prefixed `command`. Envelopes of ports the host does not know are not passed to the plugin.

## Example

`wasm-plugins/example` is a MoonBit project (tag 64, state = bitset over `board * 128 + key`, label `チェック`). It marks tiles with a ring (entry 1), declares its marks as tile-bound (18, 19), toggles a mark per click (3), shows the count and a clear button in the tool options (7, 13), and hints against painting a marked tile with the `tile-color` port (14).

- `pnpm plugin:build` runs `moon build --target wasm --release` and copies the result to `public/plugins/example.wasm`, which is committed. CI does not build it.
- `pnpm plugin:test` runs `moon test --target wasm`.
- The `wasm` target (linear memory), not `wasm-gc`, is required. The exports and `memory` are listed in `src/moon.pkg` (`link.wasm.exports`, `export-memory-name`).
- Use no `println` or other host call: the module must have no imports.
