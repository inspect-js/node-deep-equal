'use strict';

/* globals Uint16Array */
/* eslint no-underscore-dangle: [2, { "allow": ["_compile"] }] */

var test = require('tape');

var bytesEqual = require('../bytes');
var browserBytesEqual = require('../bytes.browser');

var Module;
try {
  Module = require('module'); // eslint-disable-line global-require
} catch (e) { /**/ }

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

test('bytesEqual: browser', { skip: !browserBytesEqual }, function (t) {
  var buffer = new ArrayBuffer(16);
  var bytes = new Uint8Array(buffer);
  bytes.set([1, 2, 3, 4, 1, 2, 3, 4, 9, 1, 2, 3, 4, 5, 6, 7]);

  t.equal(browserBytesEqual(new Uint8Array(buffer, 0, 4), new Uint8Array(buffer, 4, 4)), true, 'same bytes, compared 4 at a time');
  t.equal(browserBytesEqual(new Uint8Array(buffer, 0, 4), new Uint8Array(buffer, 12, 4)), false, 'different bytes, compared 4 at a time');
  t.equal(browserBytesEqual(new Uint8Array(buffer, 0, 2), new Uint8Array(buffer, 4, 2)), true, 'same bytes, compared 2 at a time');
  t.equal(browserBytesEqual(new Uint8Array(buffer, 0, 2), new Uint8Array(buffer, 2, 2)), false, 'different bytes, compared 2 at a time');
  t.equal(browserBytesEqual(new Uint8Array(buffer, 0, 4), new Uint8Array(buffer, 9, 4)), true, 'same bytes, at an odd offset');
  t.equal(browserBytesEqual(new Uint8Array(buffer, 0, 3), new Uint8Array(buffer, 8, 3)), false, 'different bytes, at an even and an odd offset');
  t.equal(browserBytesEqual(new Uint8Array(buffer, 0, 2), new Uint8Array(buffer, 0, 3)), false, 'different lengths');
  t.equal(browserBytesEqual(new Uint16Array(buffer, 0, 2), new Uint16Array(buffer, 4, 2)), true, 'multi-byte elements');
  t.equal(browserBytesEqual(new Uint8Array(0), new Uint8Array(0)), true, 'empty views');

  t.end();
});

test('bytesEqual: browser, without the TypedArray getters', { skip: !browserBytesEqual || !Module || !Module.prototype._compile }, function (t) {
  var proto = Object.getPrototypeOf(Uint8Array.prototype);
  var descriptor = Object.getOwnPropertyDescriptor(proto, 'buffer');
  var browserPath = require.resolve('../bytes.browser');
  var originalCompile = Module.prototype._compile;
  var cache = require.cache;
  var saved = {};
  var key;
  // `get-intrinsic` caches what it has found, so every module needs to be loaded fresh
  for (key in cache) { // eslint-disable-line no-restricted-syntax
    if (Object.prototype.hasOwnProperty.call(cache, key)) {
      saved[key] = cache[key];
      delete cache[key];
    }
  }
  // node's module loader itself needs the getter to read files, so it's only removed while the module itself runs
  require('call-bound'); // eslint-disable-line global-require
  require('get-intrinsic'); // eslint-disable-line global-require
  Module.prototype._compile = function (content, filename) {
    if (filename !== browserPath) {
      return originalCompile.apply(this, arguments);
    }
    delete proto.buffer;
    try {
      return originalCompile.apply(this, arguments);
    } finally {
      Object.defineProperty(proto, 'buffer', descriptor);
    }
  };
  try {
    t.equal(require('../bytes.browser'), null, 'is `null`, so element-wise comparison is used'); // eslint-disable-line global-require
  } finally {
    Module.prototype._compile = originalCompile;
    for (key in cache) { // eslint-disable-line no-restricted-syntax
      if (Object.prototype.hasOwnProperty.call(cache, key)) {
        delete cache[key];
      }
    }
    for (key in saved) { // eslint-disable-line no-restricted-syntax
      if (Object.prototype.hasOwnProperty.call(saved, key)) {
        cache[key] = saved[key];
      }
    }
  }

  t.end();
});
