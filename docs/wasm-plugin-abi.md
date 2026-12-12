# WebAssembly plugin ABI v1

## Sandbox

- The module must have no imports. It is instantiated with `{}`; a module with any import is rejected.
- The URL is added in the settings (機能). The state lives in the URL section of its tag (opaque bytes).

## Required exports

| export                        | type        | meaning                                  |
| ----------------------------- | ----------- | ---------------------------------------- |
| `memory`                      | memory      | linear memory                            |
| `abi_version`                 | `() -> i32` | must be `1`                              |
| `tag`                         | `() -> i32` | 64..127, unique among loaded plugins     |
| `label_ptr`, `label_len`      | `() -> i32` | UTF-8 label in memory, 1..64 bytes       |
| `state_ptr`, `state_capacity` | `() -> i32` | state buffer in memory, capacity 0..4096 |

## Optional exports

| export     | type                                                                | meaning                                                                                                                      |
| ---------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `scope`    | `() -> i32`                                                         | 0 round, 1 tiles, 2 lattice, 3 persistent (default 3). Scope-based resets empty the state; palette removal does not touch it |
| `decorate` | `(len, board, key, x, y, w, h) -> i32`                              | appearance delta of one tile                                                                                                 |
| `on_tile`  | `(len, board, key, x, y, w, h, latticeWidth, latticeHeight) -> i32` | tool click: new state length written in place (<= capacity), or -1 for no change                                             |

`key` is `tile.key` (anchor unit id, `x + y * latticeWidth`). `len` is the current state length.

## Host guarantee

Before each call, `buffer[0..capacity)` holds the current state followed by zeros (the host skips rewriting when the state reference did not change since the last call). A state longer than the capacity is treated as not callable.

## decorate return value

- bits 0-7: background palette number (1-based, 0 = keep)
- bits 8-15: ring palette number (1-based, 0 = keep)
- bit 16: conceal the content with the label `?`

Numbers outside the palette are ignored. A trap is logged and treated as 0 / -1.

## Example

`wasm-plugins/example` is a MoonBit project (tag 64, scope round, state = bitset over `board * 128 + key`, ring palette 1 for marked tiles, label `チェック`).

- `pnpm plugin:build` runs `moon build --target wasm --release` and copies the result to `public/plugins/example.wasm`, which is committed. CI does not build it.
- `pnpm plugin:test` runs `moon test --target wasm`.
- The `wasm` target (linear memory), not `wasm-gc`, is required. The exports and `memory` are listed in `src/moon.pkg` (`link.wasm.exports`, `export-memory-name`).
- The state buffer and the label are a `FixedArray[Byte]` and a `Bytes` held in top-level bindings. `extern "wasm"` functions with inline `local.get 0` return their addresses for `state_ptr` and `label_ptr`. Use no `println` or other host call: the module must have no imports.
