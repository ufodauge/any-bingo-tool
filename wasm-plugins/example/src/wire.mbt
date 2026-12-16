///|
pub const IO_CAPACITY : Int = 16384

///|
let io : FixedArray[Byte] = FixedArray::make(IO_CAPACITY, b'\x00')

///|
#borrow(buffer)
extern "wasm" fn address_of_fixed(buffer : FixedArray[Byte]) -> Int =
  #|(func (param i32) (result i32) local.get 0)

///|
pub fn io_address() -> Int {
  address_of_fixed(io)
}

///|
pub struct Cursor {
  mut pos : Int
}

///|
pub fn Cursor::new(pos : Int) -> Cursor {
  { pos, }
}

///|
pub fn Cursor::byte(self : Cursor) -> Int {
  let value = io[self.pos].to_int()
  self.pos = self.pos + 1
  value
}

///|
pub fn Cursor::varint(self : Cursor) -> Int {
  let mut result = 0
  let mut shift = 0
  let mut more = true
  while more {
    let next = self.byte()
    result = result.lor(next.land(0x7f) << shift)
    shift = shift + 7
    more = next.land(0x80) != 0
  }
  result
}

///|
pub fn Cursor::skip(self : Cursor, length : Int) -> Unit {
  self.pos = self.pos + length
}

///|
pub fn Cursor::skip_sized(self : Cursor) -> Unit {
  self.skip(self.varint())
}

///|
pub fn Cursor::is_sized(self : Cursor, expected : Bytes) -> Bool {
  let length = self.varint()
  let mut same = length == expected.length()
  for i = 0; same && i < length; i = i + 1 {
    same = io[self.pos + i].to_int() == expected[i].to_int()
  }
  self.skip(length)
  same
}

///|
pub fn Cursor::put_byte(self : Cursor, value : Int) -> Unit {
  io[self.pos] = value.to_byte()
  self.pos = self.pos + 1
}

///|
pub fn Cursor::put_varint(self : Cursor, value : Int) -> Unit {
  let mut rest = value
  while rest >= 128 {
    self.put_byte(rest.land(0x7f).lor(0x80))
    rest = rest >> 7
  }
  self.put_byte(rest)
}

///|
pub fn Cursor::put_bytes(self : Cursor, bytes : Bytes) -> Unit {
  for i = 0; i < bytes.length(); i = i + 1 {
    self.put_byte(bytes[i].to_int())
  }
}

///|
pub fn Cursor::put_sized(self : Cursor, bytes : Bytes) -> Unit {
  self.put_varint(bytes.length())
  self.put_bytes(bytes)
}

///|
pub fn Cursor::put_fixed_sized(self : Cursor, bytes : FixedArray[Byte]) -> Unit {
  self.put_varint(bytes.length())
  for i = 0; i < bytes.length(); i = i + 1 {
    self.put_byte(bytes[i].to_int())
  }
}

///|
pub fn zigzag(value : Int) -> Int {
  if value >= 0 {
    value * 2
  } else {
    -value * 2 - 1
  }
}
