'use strict';

/* eslint no-underscore-dangle: [2, { "allow": ["_load"] }] */

var test = require('tape');
var forEach = require('for-each');
var keys = require('object-keys');
var hasSymbols = require('has-symbols')();
var availableTypedArrays = require('available-typed-arrays')();

var pkgs = require('../brands.browser');
var brands = require('../brands');

var brandNames = keys(pkgs).sort();

var setProto = Object.setPrototypeOf;

function tag(obj, value) {
  if (hasSymbols && Symbol.toStringTag && Object.defineProperty) {
    Object.defineProperty(obj, Symbol.toStringTag, { value: value });
  }
  return obj;
}

function tryRequire(name) {
  try {
    return require(name); // eslint-disable-line global-require
  } catch (e) {
    return null;
  }
}

var util = tryRequire('util');
var Module = tryRequire('module');
var vm = tryRequire('vm');

function makeValues() {
  var values = [];
  function add(name, getter) {
    var value;
    try {
      value = getter();
    } catch (e) {
      return;
    }
    values.push({ name: name, value: value });
  }
  function addVariants(name, getter) {
    add(name, getter);
    add('null-proto ' + name, function () { return setProto(getter(), null); });
    add('Object-proto ' + name, function () { return setProto(getter(), Object.prototype); });
    add('Proxy of ' + name, function () { return new Proxy(getter(), {}); });
  }

  add('undefined', function () { return void undefined; });
  add('null', function () { return null; });
  add('0', function () { return 0; });
  add('string', function () { return 'a'; });
  add('true', function () { return true; });
  add('symbol', function () { return Symbol('x'); });
  add('bigint', function () { return BigInt(1); });
  add('function', function () { return function () {}; });
  add('object', function () { return {}; });
  add('array', function () { return []; });
  add('Object.create(null)', function () { return Object.create(null); });
  add('arguments-like', function () { return { length: 0, callee: function () {} }; });

  addVariants('strict arguments', function () {
    return (function () { return arguments; }());
  });
  addVariants('sloppy arguments', function () {
    return Function('return arguments')(); // eslint-disable-line no-new-func
  });
  add('tagged arguments', function () {
    return tag((function () { return arguments; }()), 'Arguments');
  });

  addVariants('Date', function () { return new Date(0); });
  addVariants('Map', function () { return new Map(); });
  addVariants('Set', function () { return new Set(); });
  addVariants('WeakMap', function () { return new WeakMap(); });
  addVariants('WeakSet', function () { return new WeakSet(); });
  addVariants('ArrayBuffer', function () { return new ArrayBuffer(1); });
  addVariants('SharedArrayBuffer', function () { return new SharedArrayBuffer(1); });
  addVariants('DataView', function () { return new DataView(new ArrayBuffer(1)); });
  addVariants('Buffer', function () { return Buffer.from ? Buffer.from('a') : new Buffer('a'); });
  forEach(availableTypedArrays, function (name) {
    addVariants(name, function () { return new global[name](1); });
  });

  addVariants('boxed string', function () { return Object('a'); });
  addVariants('boxed number', function () { return Object(1); });
  addVariants('boxed boolean', function () { return Object(true); });
  addVariants('boxed symbol', function () { return Object(Symbol('x')); });
  addVariants('boxed bigint', function () { return Object(BigInt(1)); });

  forEach([
    'Arguments',
    'ArrayBuffer',
    'BigInt',
    'Boolean',
    'DataView',
    'Date',
    'Map',
    'Number',
    'Set',
    'SharedArrayBuffer',
    'String',
    'Symbol',
    'Uint8Array',
    'WeakMap',
    'WeakSet'
  ], function (name) {
    if (hasSymbols && Symbol.toStringTag) {
      add('fake ' + name, function () { return tag({}, name); });
    }
    if (typeof global[name] === 'function' && global[name].prototype) {
      add('Object.create(' + name + '.prototype)', function () { return Object.create(global[name].prototype); });
    }
  });

  if (vm && vm.runInNewContext) {
    forEach([
      'new Date(0)',
      'new Map()',
      'new Set()',
      'new WeakMap()',
      'new WeakSet()',
      'new ArrayBuffer(1)',
      'new SharedArrayBuffer(1)',
      'new DataView(new ArrayBuffer(1))',
      'new Uint8Array(1)',
      'new Float64Array(1)',
      'Object("a")',
      'Object(1)',
      'Object(true)',
      'Object(Symbol("x"))',
      'Object(BigInt(1))',
      '(function () { return arguments; }())',
      '({})',
      '[]'
    ], function (source) {
      add('cross-realm ' + source, function () { return vm.runInNewContext(source); });
    });
  }

  return values;
}

test('brands: parity with the underlying packages', function (t) {
  t.deepEqual(keys(brands).sort(), brandNames, 'same brand names');

  forEach(makeValues(), function (entry) {
    forEach(brandNames, function (name) {
      t.equal(
        brands[name](entry.value),
        pkgs[name](entry.value),
        name + '(' + entry.name + ') matches the package'
      );
    });
  });

  t.end();
});

test('brands: fallback when `util.types` is unavailable', { skip: !util || !Module || !Module._load }, function (t) {
  var brandsPath = require.resolve('../brands');
  var originalTypes = util.types;
  var originalLoad = Module._load;

  function loadFresh() {
    delete require.cache[brandsPath];
    try {
      return require('../brands'); // eslint-disable-line global-require
    } finally {
      delete require.cache[brandsPath];
    }
  }

  function assertFallback(fallback, msg) {
    forEach(brandNames, function (name) {
      t.equal(fallback[name], pkgs[name], msg + ': ' + name + ' is the package');
    });
  }

  t.teardown(function () {
    util.types = originalTypes;
    Module._load = originalLoad;
    delete require.cache[brandsPath];
  });

  util.types = void undefined;
  assertFallback(loadFresh(), 'no `util.types`');

  var stubTypes = {};
  util.types = stubTypes;
  assertFallback(loadFresh(), 'empty `util.types`');

  forEach(['isMap', 'isSet', 'isWeakMap'], function (name) {
    stubTypes[name] = function () { return false; };
    t.equal(loadFresh().whichCollection, pkgs.whichCollection, 'whichCollection falls back with a partial `util.types` (up to ' + name + ')');
  });

  util.types = originalTypes;

  var typedArrayProto = typeof Uint8Array === 'function' && Object.getPrototypeOf(Uint8Array.prototype);
  var tagDescriptor = typedArrayProto
    && hasSymbols
    && Object.getOwnPropertyDescriptor(typedArrayProto, Symbol.toStringTag);
  if (tagDescriptor) {
    delete typedArrayProto[Symbol.toStringTag];
    try {
      t.equal(
        loadFresh().whichTypedArray,
        pkgs.whichTypedArray,
        'whichTypedArray falls back without the TypedArray `Symbol.toStringTag` getter'
      );
    } finally {
      Object.defineProperty(typedArrayProto, Symbol.toStringTag, tagDescriptor);
    }
  }

  Module._load = function (request) {
    if (request === 'util') {
      throw new Error('no util');
    }
    return originalLoad.apply(this, arguments);
  };
  assertFallback(loadFresh(), '`util` cannot be required');
  Module._load = originalLoad;

  t.end();
});
