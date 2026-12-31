'use strict';
// QR Code version 5-L, byte mode, mask 0. Maximum 106 UTF-8 bytes.
module.exports = function qrSvg(text) {
  var bytes = Array.prototype.slice.call(Buffer.from(text, 'utf8'));
  if (bytes.length > 106) { throw new Error('QR address too long'); }
  var bits = [];
  function put(n, count) { for (var k = count - 1; k >= 0; k--) { bits.push((n >>> k) & 1); } }
  put(4, 4); put(bytes.length, 8);
  bytes.forEach(function (b) { put(b, 8); });
  for (var i = 0; i < 4 && bits.length < 864; i++) { bits.push(0); }
  while (bits.length % 8) { bits.push(0); }
  var data = [];
  for (i = 0; i < bits.length; i += 8) { var b = 0; for (var j = 0; j < 8; j++) { b = b * 2 + bits[i + j]; } data.push(b); }
  for (i = 0; data.length < 108; i++) { data.push(i % 2 ? 17 : 236); }
  function mul(a, b) { var x = 0; while (b) { if (b & 1) { x ^= a; } b >>>= 1; a <<= 1; if (a & 256) { a ^= 285; } } return x; }
  var gen = [1], root = 1;
  for (i = 0; i < 26; i++) { var next = new Array(gen.length + 1).fill(0); for (j = 0; j < gen.length; j++) { next[j] ^= gen[j]; next[j + 1] ^= mul(gen[j], root); } gen = next; root = mul(root, 2); }
  var ecc = new Array(26).fill(0);
  data.forEach(function (v) { var factor = v ^ ecc.shift(); ecc.push(0); for (var k = 0; k < 26; k++) { ecc[k] ^= mul(gen[k + 1], factor); } });
  var code = data.concat(ecc), size = 37, grid = [], fixed = [];
  for (i = 0; i < size; i++) { grid[i] = []; fixed[i] = []; }
  function set(x, y, v) { if (x >= 0 && y >= 0 && x < size && y < size) { grid[y][x] = !!v; fixed[y][x] = true; } }
  function finder(x, y) { for (var dy = -1; dy <= 7; dy++) { for (var dx = -1; dx <= 7; dx++) { set(x + dx, y + dy, dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4))); } } }
  finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
  for (i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  for (i = -2; i <= 2; i++) { for (j = -2; j <= 2; j++) { set(30 + j, 30 + i, Math.max(Math.abs(i), Math.abs(j)) !== 1); } }
  // Reserve format cells before placing payload.
  for (i = 0; i < 9; i++) { if (i !== 6) { set(8, i, false); set(i, 8, false); } }
  for (i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, false); }
  set(8, size - 8, true);
  var bitIndex = 0, upward = true;
  for (var right = size - 1; right >= 1; right -= 2) {
    if (right === 6) { right--; }
    for (var n = 0; n < size; n++) { var y = upward ? size - 1 - n : n; for (var c = 0; c < 2; c++) { var x = right - c; if (!fixed[y][x]) { var value = bitIndex < code.length * 8 ? (code[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1 : 0; grid[y][x] = !!(value ^ ((x + y) % 2 === 0 ? 1 : 0)); bitIndex++; } } }
    upward = !upward;
  }
  // Format: error correction L and mask 0, BCH encoded and XOR masked.
  var format = 8 << 10, remainder = format;
  for (i = 14; i >= 10; i--) { if ((remainder >>> i) & 1) { remainder ^= 0x537 << (i - 10); } }
  format = (format | remainder) ^ 0x5412;
  function f(k) { return ((format >>> k) & 1) !== 0; }
  for (i = 0; i <= 5; i++) { set(8, i, f(i)); }
  set(8, 7, f(6)); set(8, 8, f(7)); set(7, 8, f(8));
  for (i = 9; i < 15; i++) { set(14 - i, 8, f(i)); }
  for (i = 0; i < 8; i++) { set(size - 1 - i, 8, f(i)); }
  for (i = 8; i < 15; i++) { set(8, size - 15 + i, f(i)); }
  set(8, size - 8, true);
  var shapes = [];
  for (var row = 0; row < size; row++) { for (var col = 0; col < size; col++) { if (grid[row][col]) { shapes.push('M' + (col + 4) + ' ' + (row + 4) + 'h1v1h-1z'); } } }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="450" height="450" viewBox="0 0 45 45" shape-rendering="crispEdges"><path fill="white" d="M0 0h45v45H0z"/><path fill="black" d="' + shapes.join('') + '"/></svg>';
};
