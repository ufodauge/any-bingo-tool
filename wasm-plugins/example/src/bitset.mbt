///|
const KEYS_PER_BOARD : Int = 128

///|
pub const BIT_COUNT : Int = 256

///|
pub const STATE_BYTES : Int = 32

///|
pub fn bit_index(board : Int, key : Int) -> Int? {
  let index = board * KEYS_PER_BOARD + key
  if index < 0 || index >= BIT_COUNT {
    None
  } else {
    Some(index)
  }
}

///|
pub fn is_set(bits : FixedArray[Byte], index : Int) -> Bool {
  bits[index / 8].to_int().land(1 << (index % 8)) != 0
}

///|
pub fn toggle(bits : FixedArray[Byte], index : Int) -> Unit {
  bits[index / 8] = bits[index / 8].to_int().lxor(1 << (index % 8)).to_byte()
}
