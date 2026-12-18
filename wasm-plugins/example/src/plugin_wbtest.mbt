///|
fn begin_request(checked : Array[Int]) -> Cursor {
  let bits = FixedArray::make(STATE_BYTES, b'\x00')
  for i = 0; i < checked.length(); i = i + 1 {
    toggle(bits, checked[i])
  }
  let cursor = Cursor::new(0)
  cursor.put_fixed_sized(bits)
  cursor.put_varint(0)
  cursor.put_varint(0)
  cursor
}

///|
fn response_bytes(length : Int) -> Array[Int] {
  Array::makei(length, fn(i) { io[i].to_int() })
}

///|
test "abi_version は 2、io_capacity は交換用の領域の大きさ" {
  assert_eq(abi_version(), 2)
  assert_eq(io_capacity(), IO_CAPACITY)
}

///|
test "マニフェストは、タグ 64 と 5 つの entry を宣言する" {
  let length = manifest()
  assert_true(length > 0)
  let cursor = Cursor::new(0)
  assert_true(cursor.is_sized(b"example"))
  assert_eq(cursor.varint(), 64)
}

///|
test "チェックしたマスだけ、輪を返す" {
  let request = begin_request([4])
  request.put_varint(0)
  request.put_varint(4)
  assert_eq(call(1, request.pos), 9)
  assert_eq(response_bytes(9), [0, 1, 0, 0, 0, 0, 0, 0, 0])
  let other = begin_request([4])
  other.put_varint(0)
  other.put_varint(3)
  assert_eq(call(1, other.pos), -1)
}

///|
test "クリックしたマスの bit を切り替えた状態を、set-state で返す" {
  let request = begin_request([1])
  request.put_varint(0)
  request.put_byte(0)
  request.put_varint(0)
  request.put_varint(4)
  let length = call(3, request.pos)
  assert_eq(length, 1 + 1 + 1 + STATE_BYTES)
  assert_eq(response_bytes(4), [1, 0, STATE_BYTES, 18])
}

///|
test "意図 1 を受けると、状態をすべて 0 にする" {
  let request = begin_request([1, 4])
  request.put_varint(1)
  request.put_byte(1)
  request.put_byte(0)
  let length = call(13, request.pos)
  assert_eq(length, 3 + STATE_BYTES)
  assert_eq(response_bytes(4), [1, 0, STATE_BYTES, 0])
}

///|
test "チェック済みのマスを塗る tile-color の命令を、ヒントとして拒む" {
  let request = begin_request([4])
  request.put_sized(b"tile-color")
  request.put_varint(5)
  request.put_byte(0)
  request.put_varint(0)
  request.put_varint(1)
  request.put_varint(4)
  request.put_varint(2)
  request.put_sized(b"fill")
  assert_eq(call(14, request.pos), 2)
  assert_eq(response_bytes(2), [1, 1])
}

///|
test "知らない entry は結果なし" {
  let request = begin_request([])
  assert_eq(call(99, request.pos), -1)
}
