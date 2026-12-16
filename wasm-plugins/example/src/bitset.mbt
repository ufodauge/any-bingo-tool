///|
const KEYS_PER_BOARD : Int = 128

///|
pub const BIT_COUNT : Int = 256

///|
pub const STATE_BYTES : Int = 32

///|
pub fn bit_index(board : Int, key : Int) -> Int? {
  let index = board * KEYS_PER_BOARD + key
  if board < 0 || key < 0 || key >= KEYS_PER_BOARD || index >= BIT_COUNT {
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

///|
pub fn count_set(bits : FixedArray[Byte]) -> Int {
  let mut count = 0
  for index = 0; index < BIT_COUNT; index = index + 1 {
    if is_set(bits, index) {
      count = count + 1
    }
  }
  count
}

///|
pub fn clear(bits : FixedArray[Byte]) -> Unit {
  for i = 0; i < bits.length(); i = i + 1 {
    bits[i] = b'\x00'
  }
}
