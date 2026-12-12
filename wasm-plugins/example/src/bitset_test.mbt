///|
test "board と key から bit の位置が決まる" {
  assert_eq(bit_index(0, 5), Some(5))
  assert_eq(bit_index(1, 5), Some(133))
  assert_eq(bit_index(1, 127), Some(255))
}

///|
test "範囲外の board と key は bit の位置にならない" {
  assert_eq(bit_index(2, 0), None)
  assert_eq(bit_index(0, -1), None)
  assert_eq(bit_index(-1, 0), None)
}

///|
test "toggle は 1 つの bit だけを反転する" {
  let bits = FixedArray::make(STATE_BYTES, b'\x00')
  toggle(bits, 4)
  assert_true(is_set(bits, 4))
  assert_false(is_set(bits, 3))
  assert_false(is_set(bits, 5))
  assert_eq(bits[0].to_int(), 16)
}

///|
test "toggle を 2 回呼ぶと元に戻る" {
  let bits = FixedArray::make(STATE_BYTES, b'\x00')
  toggle(bits, 133)
  assert_true(is_set(bits, 133))
  toggle(bits, 133)
  assert_false(is_set(bits, 133))
}

///|
test "最後の bit は最後の byte の最上位" {
  let bits = FixedArray::make(STATE_BYTES, b'\x00')
  toggle(bits, BIT_COUNT - 1)
  assert_eq(bits[STATE_BYTES - 1].to_int(), 128)
}

///|
test "on_tile は印を切り替えて状態の長さを返し、decorate はリングを返す" {
  assert_eq(decorate(0, 0, 4, 0, 0, 1, 1), 0)
  assert_eq(on_tile(0, 0, 4, 0, 0, 1, 1, 3, 3), 32)
  assert_eq(decorate(0, 0, 4, 0, 0, 1, 1), 256)
  assert_eq(on_tile(0, 0, 4, 0, 0, 1, 1, 3, 3), 32)
  assert_eq(decorate(0, 0, 4, 0, 0, 1, 1), 0)
}

///|
test "範囲外のマスは on_tile が -1 を返し decorate が 0 を返す" {
  assert_eq(on_tile(0, 2, 0, 0, 0, 1, 1, 3, 3), -1)
  assert_eq(decorate(0, 2, 0, 0, 0, 1, 1), 0)
}
