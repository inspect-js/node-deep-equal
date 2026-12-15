'use strict';

var test = require('tape');

// load every dependency, and resolve every path, while `Object.keys` is intact
require('../');
require('object-keys/implementation');

var origKeys = Object.keys;
var indexPath = require.resolve('../');
var objectKeysPath = require.resolve('object-keys');
var objectKeysImplPath = require.resolve('object-keys/implementation');

function purge() {
  delete require.cache[indexPath];
  delete require.cache[objectKeysPath];
  delete require.cache[objectKeysImplPath];
}

function loadWithoutNativeKeys() {
  purge();
  Object.keys = undefined;
  try {
    return require('../'); // eslint-disable-line global-require
  } catch (e) {
    // older node's module loader itself calls `Object.keys` when resolving a path it hasn't cached
    return null;
  } finally {
    Object.keys = origKeys;
    purge();
  }
}

var deepEqual = loadWithoutNativeKeys();

test('key comparison without a native `Object.keys`', { skip: !deepEqual }, function (t) {
  t.equal(deepEqual({ a: 1, b: 2, c: 3 }, { a: 1, b: 2, c: 3 }), true, 'same keys, same order');
  t.equal(deepEqual({ a: 1, b: 2, c: 3 }, { a: 1, c: 3, b: 2 }), true, 'same keys, different order');
  t.equal(deepEqual({ c: 3, b: 2, a: 1 }, { a: 1, b: 2, c: 3 }), true, 'same keys, reversed order');
  t.equal(deepEqual({ a: 1, b: 2, c: 3 }, { a: 1, x: 2, c: 3 }), false, 'different middle key');
  t.equal(deepEqual({ a: 1, b: 2, c: 3 }, { a: 1, c: 3, x: 2 }), false, 'different key, different order');
  t.equal(deepEqual({ x: 1, b: 2 }, { b: 2, a: 1 }), false, 'different first key, different order');
  t.equal(deepEqual({ a: 1, b: 2 }, { b: 2, a: 1 }, { strict: true }), true, 'strict: same keys, different order');

  t.end();
});
