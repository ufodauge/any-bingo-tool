///|
let state : FixedArray[Byte] = FixedArray::make(64, b'\x00')

///|
let label : Bytes = b"\xe3\x83\x81\xe3\x82\xa7\xe3\x83\x83\xe3\x82\xaf"

///|
#borrow(buffer)
extern "wasm" fn address_of_fixed(buffer : FixedArray[Byte]) -> Int =
  #|(func (param i32) (result i32) local.get 0)

///|
#borrow(bytes)
extern "wasm" fn address_of_bytes(bytes : Bytes) -> Int =
  #|(func (param i32) (result i32) local.get 0)

///|
const ABI_VERSION : Int = 1

///|
const TAG : Int = 64

///|
const SCOPE_ROUND : Int = 0

///|
const RING_PALETTE_NUMBER : Int = 1

///|
const RING_SHIFT : Int = 8

///|
const NO_CHANGE : Int = -1

///|
pub fn abi_version() -> Int {
  ABI_VERSION
}

///|
pub fn tag() -> Int {
  TAG
}

///|
pub fn scope() -> Int {
  SCOPE_ROUND
}

///|
pub fn label_ptr() -> Int {
  address_of_bytes(label)
}

///|
pub fn label_len() -> Int {
  label.length()
}

///|
pub fn state_ptr() -> Int {
  address_of_fixed(state)
}

///|
pub fn state_capacity() -> Int {
  state.length()
}

///|
pub fn decorate(
  _len : Int,
  board : Int,
  key : Int,
  _x : Int,
  _y : Int,
  _w : Int,
  _h : Int,
) -> Int {
  match bit_index(board, key) {
    Some(index) if is_set(state, index) => RING_PALETTE_NUMBER << RING_SHIFT
    _ => 0
  }
}

///|
pub fn on_tile(
  _len : Int,
  board : Int,
  key : Int,
  _x : Int,
  _y : Int,
  _w : Int,
  _h : Int,
  _lattice_width : Int,
  _lattice_height : Int,
) -> Int {
  match bit_index(board, key) {
    Some(index) => {
      toggle(state, index)
      STATE_BYTES
    }
    None => NO_CHANGE
  }
}
