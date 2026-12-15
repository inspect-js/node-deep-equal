'use strict';

var callBound = require('call-bound');

var $buffer = callBound('%TypedArray.prototype.buffer%', true);
var $byteOffset = callBound('%TypedArray.prototype.byteOffset%', true);
var $byteLength = callBound('%TypedArray.prototype.byteLength%', true);

// `Buffer` inherits from `Uint8Array`, so in node versions without their own `Buffer.from`, it's `Uint8Array.from`
var hasBufferFrom = typeof Buffer === 'function'
  && typeof Buffer.from === 'function'
  && Buffer.from !== Uint8Array.from;

function bytes(view) {
  return Buffer.from($buffer(view), $byteOffset(view), $byteLength(view));
}

module.exports = hasBufferFrom && $buffer && $byteOffset && $byteLength
  ? function bytesEqual(a, b) {
    return bytes(a).equals(bytes(b));
  }
  : null;
