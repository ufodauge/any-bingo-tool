///|
let state : FixedArray[Byte] = FixedArray::make(32, b'\x00')

///|
const ABI_VERSION : Int = 2

///|
const NO_RESULT : Int = -1

///|
const ENTRY_DECORATE_TILE : Int = 1

///|
const ENTRY_TOOL_CLICK : Int = 3

///|
const ENTRY_TOOL_OPTIONS : Int = 7

///|
const ENTRY_HANDLE_INTENT : Int = 13

///|
const ENTRY_JUDGE : Int = 14

///|
const ENTRY_TOOL_GRABBABLE : Int = 20

///|
const ENTRY_STATE_OCCUPIES : Int = 18

///|
const ENTRY_STATE_RELOCATE : Int = 19

///|
const INTENT_CLEAR : Int = 1

///|
const TARGET_TILE : Int = 0

///|
const OP_SET_STATE : Int = 0

///|
const VIEW_COUNTER : Int = 0

///|
const VIEW_BUTTON : Int = 1

///|
const VERDICT_DENY : Int = 1

///|
const STRENGTH_HINT : Int = 1

///|
const RING_PALETTE_DECORATION : Bytes = b"\x00\x01\x00\x00\x00\x00\x00\x00\x00"

///|
const LABEL : Bytes = b"\xe3\x83\x81\xe3\x82\xa7\xe3\x83\x83\xe3\x82\xaf"

///|
const COUNT_LABEL : Bytes = b"\xe3\x83\x81\xe3\x82\xa7\xe3\x83\x83\xe3\x82\xaf\xe3\x81\xae\xe6\x95\xb0"

///|
const CLEAR_LABEL : Bytes = b"\xe3\x83\x81\xe3\x82\xa7\xe3\x83\x83\xe3\x82\xaf\xe3\x82\x92\xe5\xa4\x96\xe3\x81\x99"

///|
const TILE_COLOR_PORT : Bytes = b"tile-color"

///|
pub fn abi_version() -> Int {
  ABI_VERSION
}

///|
pub fn io_ptr() -> Int {
  io_address()
}

///|
pub fn io_capacity() -> Int {
  IO_CAPACITY
}

///|
pub fn manifest() -> Int {
  let out = Cursor::new(0)
  out.put_sized(b"example")
  out.put_varint(64)
  out.put_sized(LABEL)
  out.put_sized(b"check")
  out.put_byte(0)
  out.put_byte(0)
  out.put_varint(0)
  out.put_byte(1)
  out.put_byte(0)
  out.put_varint(STATE_BYTES)
  out.put_byte(0)
  out.put_varint(0)
  out.put_byte(1)
  out.put_byte(3)
  out.put_varint(8)
  out.put_byte(ENTRY_DECORATE_TILE)
  out.put_byte(ENTRY_TOOL_CLICK)
  out.put_byte(ENTRY_TOOL_OPTIONS)
  out.put_byte(ENTRY_HANDLE_INTENT)
  out.put_byte(ENTRY_JUDGE)
  out.put_byte(ENTRY_STATE_OCCUPIES)
  out.put_byte(ENTRY_STATE_RELOCATE)
  out.put_byte(ENTRY_TOOL_GRABBABLE)
  out.put_varint(1)
  out.put_sized(b"check")
  out.put_sized(LABEL)
  out.put_sized(b"check")
  out.put_byte(1)
  out.put_varint(1)
  out.put_byte(TARGET_TILE)
  out.put_byte(0)
  out.put_byte(0)
  out.put_varint(3)
  out.put_byte(0)
  out.put_byte(1)
  out.put_byte(5)
  out.put_byte(0)
  out.pos
}

///|
fn load_state(cursor : Cursor) -> Unit {
  let length = cursor.varint()
  for i = 0; i < STATE_BYTES; i = i + 1 {
    state[i] = if i < length { io[cursor.pos + i] } else { b'\x00' }
  }
  cursor.skip(length)
}

///|
fn skip_ports(cursor : Cursor) -> Unit {
  let count = cursor.varint()
  for i = 0; i < count; i = i + 1 {
    cursor.skip_sized()
    cursor.skip_sized()
  }
}

///|
fn load_context(cursor : Cursor) -> Unit {
  load_state(cursor)
  cursor.skip_sized()
  skip_ports(cursor)
}

///|
fn write_state_ops(out : Cursor) -> Int {
  out.put_varint(1)
  out.put_byte(OP_SET_STATE)
  out.put_fixed_sized(state)
  out.pos
}

///|
fn decorate_tile(cursor : Cursor) -> Int {
  let board = cursor.varint()
  let key = cursor.varint()
  match bit_index(board, key) {
    Some(index) if is_set(state, index) => {
      let out = Cursor::new(0)
      out.put_bytes(RING_PALETTE_DECORATION)
      out.pos
    }
    _ => NO_RESULT
  }
}

///|
fn tool_click(cursor : Cursor) -> Int {
  let _tool = cursor.varint()
  let kind = cursor.byte()
  let board = cursor.varint()
  let key = cursor.varint()
  let out = Cursor::new(0)
  match bit_index(board, key) {
    Some(index) if kind == TARGET_TILE => {
      toggle(state, index)
      write_state_ops(out)
    }
    _ => {
      out.put_varint(0)
      out.pos
    }
  }
}

///|
fn tool_options() -> Int {
  let checked = count_set(state)
  let out = Cursor::new(0)
  out.put_varint(2)
  out.put_byte(VIEW_COUNTER)
  out.put_sized(COUNT_LABEL)
  out.put_varint(zigzag(checked))
  out.put_byte(0)
  out.put_byte(VIEW_BUTTON)
  out.put_sized(b"eraser")
  out.put_sized(CLEAR_LABEL)
  out.put_varint(1)
  out.put_byte(INTENT_CLEAR)
  if checked == 0 {
    out.put_byte(1)
    out.put_byte(1)
  } else {
    out.put_byte(0)
  }
  out.put_byte(0)
  out.put_byte(0)
  out.put_byte(0)
  out.put_byte(0)
  out.put_byte(0)
  out.pos
}

///|
fn handle_intent(cursor : Cursor) -> Int {
  let length = cursor.varint()
  let intent = if length > 0 { io[cursor.pos].to_int() } else { 0 }
  let out = Cursor::new(0)
  if intent == INTENT_CLEAR {
    clear(state)
    write_state_ops(out)
  } else {
    out.put_varint(0)
    out.pos
  }
}

///|
fn paints_checked_tile(cursor : Cursor) -> Bool {
  let _kind = cursor.byte()
  let board = cursor.varint()
  let count = cursor.varint()
  let mut hit = false
  for i = 0; i < count; i = i + 1 {
    let key = cursor.varint()
    hit = hit ||
      (match bit_index(board, key) {
        Some(index) => is_set(state, index)
        None => false
      })
  }
  hit
}

///|
fn judge(cursor : Cursor) -> Int {
  let is_paint = cursor.is_sized(TILE_COLOR_PORT)
  let _command_length = cursor.varint()
  let denied = is_paint && paints_checked_tile(cursor)
  let out = Cursor::new(0)
  if denied {
    out.put_byte(VERDICT_DENY)
    out.put_byte(STRENGTH_HINT)
  } else {
    out.put_byte(0)
  }
  out.pos
}

///|
fn tool_grabbable(cursor : Cursor) -> Int {
  let _tool = cursor.varint()
  let kind = cursor.byte()
  let board = cursor.varint()
  let key = cursor.varint()
  let out = Cursor::new(0)
  match bit_index(board, key) {
    Some(index) if kind == TARGET_TILE && is_set(state, index) => out.put_byte(1)
    _ => out.put_byte(0)
  }
  out.pos
}

///|
fn state_occupies(cursor : Cursor) -> Int {
  let board = cursor.varint()
  let key = cursor.varint()
  let out = Cursor::new(0)
  match bit_index(board, key) {
    Some(index) if is_set(state, index) => out.put_byte(1)
    _ => out.put_byte(0)
  }
  out.pos
}

///|
fn state_relocate(cursor : Cursor) -> Int {
  let board = cursor.varint()
  let from = cursor.varint()
  let to = cursor.varint()
  match (bit_index(board, from), bit_index(board, to)) {
    (Some(source), Some(target)) if is_set(state, source) && !is_set(state, target) => {
      toggle(state, source)
      toggle(state, target)
    }
    _ => ()
  }
  let out = Cursor::new(0)
  out.put_fixed_sized(state)
  out.pos
}

///|
pub fn call(entry : Int, request_length : Int) -> Int {
  ignore(request_length)
  let cursor = Cursor::new(0)
  load_context(cursor)
  match entry {
    ENTRY_DECORATE_TILE => decorate_tile(cursor)
    ENTRY_TOOL_CLICK => tool_click(cursor)
    ENTRY_TOOL_OPTIONS => tool_options()
    ENTRY_HANDLE_INTENT => handle_intent(cursor)
    ENTRY_JUDGE => judge(cursor)
    ENTRY_TOOL_GRABBABLE => tool_grabbable(cursor)
    ENTRY_STATE_OCCUPIES => state_occupies(cursor)
    ENTRY_STATE_RELOCATE => state_relocate(cursor)
    _ => NO_RESULT
  }
}
