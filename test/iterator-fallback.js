'use strict';

var test = require('tape');

var hasCollections = typeof Map === 'function' && typeof Set === 'function';

function loadWithoutCollectionIterators() {
  var origEntries = Map.prototype.entries;
  var origValues = Set.prototype.values;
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
  delete Map.prototype.entries;
  delete Set.prototype.values;
  try {
    return require('../'); // eslint-disable-line global-require
  } finally {
    Map.prototype.entries = origEntries; // eslint-disable-line no-extend-native
    Set.prototype.values = origValues; // eslint-disable-line no-extend-native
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
}

test('Map and Set comparison without `Map.prototype.entries` or `Set.prototype.values`', { skip: !hasCollections }, function (t) {
  var deepEqual = loadWithoutCollectionIterators();

  t.equal(deepEqual(new Set([1, {}]), new Set([{}, 1]), { strict: true }), true, 'equal Sets');
  t.equal(deepEqual(new Set([1, { a: 1 }]), new Set([{ a: 2 }, 1]), { strict: true }), false, 'unequal Sets');
  t.equal(deepEqual(new Map([[1, 2], [{}, 3]]), new Map([[{}, 3], [1, 2]]), { strict: true }), true, 'equal Maps');
  t.equal(deepEqual(new Map([[1, 2], [{}, 3]]), new Map([[{}, 4], [1, 2]]), { strict: true }), false, 'unequal Maps');

  t.end();
});
