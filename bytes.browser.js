'use strict';

var callBound = require('call-bound');
var GetIntrinsic = require('get-intrinsic');

var $buffer = callBound('%TypedArray.prototype.buffer%', true);
var $byteOffset = callBound('%TypedArray.prototype.byteOffset%', true);
var $byteLength = callBound('%TypedArray.prototype.byteLength%', true);
var $Uint8Array = GetIntrinsic('%Uint8Array%', true);
var $Uint16Array = GetIntrinsic('%Uint16Array%', true);
var $Uint32Array = GetIntrinsic('%Uint32Array%', true);

// widest first; every offset and length is a multiple of the last one's size
var units = [
  $Uint32Array,
  $Uint16Array,
  $Uint8Array
];

// without a native byte comparison, compare the widest units that both views' offsets and their length allow
module.exports = $buffer && $byteOffset && $byteLength
  ? function bytesEqual(a, b) {
    var length = $byteLength(a);
    if (length !== $byteLength(b)) {
      return false;
    }
    var offsetA = $byteOffset(a);
    var offsetB = $byteOffset(b);
    var u = 0;
    var size = units[u].BYTES_PER_ELEMENT;
    while (offsetA % size !== 0 || offsetB % size !== 0 || length % size !== 0) {
      u += 1;
      size = units[u].BYTES_PER_ELEMENT;
    }
    var Unit = units[u];
    var count = length / size;
    var unitsA = new Unit($buffer(a), offsetA, count);
    var unitsB = new Unit($buffer(b), offsetB, count);
    for (var i = 0; i < count; i++) {
      if (unitsA[i] !== unitsB[i]) {
        return false;
      }
    }
    return true;
  }
  : null;
