'use strict';

/* globals Uint16Array */

var test = require('tape');

var bytesEqual = require('../bytes');
var browserBytesEqual = require('../bytes.browser');

test('bytesEqual', { skip: !bytesEqual }, function (t) {
  var buffer = new ArrayBuffer(8);
  var bytes = new Uint8Array(buffer);
  bytes.set([1, 2, 1, 2, 3, 4, 5, 6]);

  t.equal(bytesEqual(new Uint8Array(buffer, 0, 2), new Uint8Array(buffer, 2, 2)), true, 'same bytes at different offsets');
  t.equal(bytesEqual(new Uint8Array(buffer, 0, 2), new Uint8Array(buffer, 1, 2)), false, 'different bytes at different offsets');
  t.equal(bytesEqual(new Uint8Array(buffer, 0, 2), new Uint8Array(buffer, 0, 3)), false, 'different lengths');
  t.equal(bytesEqual(new Uint16Array(buffer, 0, 1), new Uint16Array(buffer, 2, 1)), true, 'multi-byte elements');
  t.equal(bytesEqual(new Uint8Array(0), new Uint8Array(0)), true, 'empty views');
  t.equal(bytesEqual(Buffer.from('abc'), Buffer.from('abc')), true, 'Buffers with the same contents');
  t.equal(bytesEqual(Buffer.from('abc'), Buffer.from('abd')), false, 'Buffers with different contents');

  t.end();
});

test('bytesEqual: without a usable `Buffer.from`', { skip: !bytesEqual }, function (t) {
  var bytesPath = require.resolve('../bytes');
  var originalFrom = Buffer.from;

  t.teardown(function () {
    Buffer.from = originalFrom;
    delete require.cache[bytesPath];
  });

  delete require.cache[bytesPath];
  Buffer.from = Uint8Array.from;
  try {
    t.equal(require('../bytes'), null, 'is `null` when `Buffer.from` is `Uint8Array.from`'); // eslint-disable-line global-require
  } finally {
    Buffer.from = originalFrom;
    delete require.cache[bytesPath];
  }

  t.end();
});

test('bytesEqual: browser', function (t) {
  t.equal(browserBytesEqual, null, 'is `null`, so element-wise comparison is used');

  t.end();
});
