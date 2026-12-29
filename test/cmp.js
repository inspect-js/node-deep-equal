'use strict';

var test = require('tape');
require('./_tape');
var assign = require('object.assign');
var gOPDs = require('object.getownpropertydescriptors');
var hasSymbols = require('has-symbols')();
var hasTypedArrays = require('has-typed-arrays')();
var semver = require('semver');
var keys = require('object-keys');
var availableTypedArrays = require('available-typed-arrays')();
var forEach = require('for-each');
var hasProto = require('has-proto')();

var safeBuffer = typeof Buffer === 'function' ? Buffer.from && Buffer.from.length > 1 ? Buffer.from : Buffer : null;
var buffersAreTypedArrays = typeof Buffer === 'function' && new Buffer(0) instanceof Uint8Array;

var isNode = typeof process === 'object' && typeof process.version === 'string';

function tag(obj, value) {
  if (hasSymbols && Symbol.toStringTag && Object.defineProperty) {
    Object.defineProperty(obj, Symbol.toStringTag, {
      value: value
    });
  }
  return obj;
}

test('equal', function (t) {
  t.deepEqualTest(
    { a: [2, 3], b: [4] },
    { a: [2, 3], b: [4] },
    'two equal objects',
    true,
    true,
    false
  );

  var obj1 = { a: [2, 3], b: [4] };
  var obj2 = { b: [4], a: [2, 3] };
  t.notDeepEqual(keys(obj1), keys(obj2), 'keys are in a different order');
  t.deepEqual(keys(obj1), keys(obj2).reverse(), 'keys are in opposite order');
  t.deepEqualTest(
    obj1,
    obj2,
    'two equal objects, in different order',
    true,
    true
  );

  t.deepEqualTest(
    { a: 2, b: '4' },
    { a: 2, b: 4 },
    'two loosely equal, strictly inequal objects',
    true,
    false
  );

  t.deepEqualTest(
    { a: 2, b: 4 },
    { a: 2, B: 4 },
    'two inequal objects',
    false,
    false
  );

  t.deepEqualTest(
    '-000',
    false,
    '`false` and `"-000"`',
    true,
    false
  );

  t.end();
});

test('Maps', { skip: typeof Map !== 'function' }, function (t) {
  t.deepEqualTest(
    new Map([['a', 1], ['b', 2]]),
    new Map([['b', 2], ['a', 1]]),
    'two equal Maps',
    true,
    true
  );

  t.deepEqualTest(
    new Map([['a', [1, 2]]]),
    new Map([['a', [2, 1]]]),
    'two Maps with inequal values on the same key',
    false,
    false
  );

  t.deepEqualTest(
    new Map([['a', 1]]),
    new Map([['b', 1]]),
    'two inequal Maps',
    false,
    false
  );

  t.deepEqualTest(
    new Map([[{}, 3], [{}, 2], [{}, 1]]),
    new Map([[{}, 1], [{}, 2], [{}, 3]]),
    'two equal Maps in different orders with object keys',
    true,
    true
  );

  t.deepEqualTest(
    new Map([[undefined, undefined]]),
    new Map([[undefined, null]]),
    'undefined keys, nullish values, loosely equal, strictly inequal',
    true,
    false
  );

  t.deepEqualTest(
    new Map([[{}, null], [true, 2], [{}, 1], [undefined, {}]]),
    new Map([[{}, 1], [true, 2], [{}, null], [undefined, {}]]),
    'two equal Maps in different orders with primitive keys',
    true,
    true
  );

  t.deepEqualTest(
    new Map([[false, 3], [{}, 2], [{}, 1]]),
    new Map([[{}, 1], [{}, 2], [false, 3]]),
    'two equal Maps in different orders with a mix of keys',
    true,
    true
  );

  t.deepEqualTest(
    new Map([[null, undefined]]),
    new Map([[null, null]]),
    'null keys, nullish values, loosely equal, strictly inequal',
    true,
    false
  );

  t.deepEqualTest(
    new Map([[undefined, 3]]),
    new Map([[null, 3]]),
    'nullish keys, loosely equal, strictly inequal',
    true,
    false
  );

  t.deepEqualTest(
    new Map([[{}, null], [true, 2], [{}, 1], [undefined, {}]]),
    new Map([[{}, 1], [true, 2], [{}, null], [undefined, {}]]),
    'two equal Maps in different orders with primitive keys',
    true,
    true
  );

  t.deepEqualTest(
    new Map([[false, 3], [{}, 2], [{}, 1]]),
    new Map([[{}, 1], [{}, 2], [false, 3]]),
    'two equal Maps in different orders with a mix of keys',
    true,
    true
  );

  t.deepEqualTest(
    new Map(),
    new Map([[{}, 1]]),
    'two inequal Maps',
    false,
    false
  );

  t.deepEqualTest(
    new Map([[{}, null], [false, 3]]),
    new Map([[{}, null], [true, 2]]),
    'two inequal maps, same size, primitive key, start with object key',
    false,
    false
  );

  t.deepEqualTest(
    new Map([[false, 3], [{}, null]]),
    new Map([[true, 2], [{}, null]]),
    'two inequal maps, same size, primitive key, start with primitive key',
    false,
    false
  );

  t.deepEqualTest(
    new Map([[undefined, null], ['+000', 2]]),
    new Map([[null, undefined], [false, '2']]),
    'primitive comparisons',
    true,
    false
  );

  t.end();
});

// node 22.16 and 23 changed `assert` to compare `WeakMap`s and `WeakSet`s by identity
var weakByIdentity = isNode && process.env.ASSERT && semver.satisfies(process.version, '^22.16 || >= 23');
test('WeakMaps', { skip: typeof WeakMap !== 'function' }, function (t) {
  t.deepEqualTest(
    new WeakMap([[Object, null], [Function, true]]),
    new WeakMap([[Function, true], [Object, null]]),
    'two equal WeakMaps',
    !weakByIdentity,
    !weakByIdentity
  );

  t.deepEqualTest(
    new WeakMap([[Object, null]]),
    new WeakMap([[Object, true]]),
    'two WeakMaps with inequal values on the same key',
    !weakByIdentity,
    !weakByIdentity
  );

  t.deepEqualTest(
    new WeakMap([[Object, null], [Function, true]]),
    new WeakMap([[Object, null]]),
    'two inequal WeakMaps',
    !weakByIdentity,
    !weakByIdentity
  );

  t.end();
});

test('Sets', { skip: typeof Set !== 'function' }, function (t) {
  t.deepEqualTest(
    new Set(['a', 1, 'b', 2]),
    new Set(['b', 2, 'a', 1]),
    'two equal Sets',
    true,
    true
  );

  t.deepEqualTest(
    new Set(['a', 1]),
    new Set(['b', 1]),
    'two inequal Sets',
    false,
    false
  );

  t.deepEqualTest(
    new Set([{}, 1, {}, {}, 2]),
    new Set([{}, 1, {}, 2, {}]),
    'two equal Sets in different orders',
    true,
    true
  );

  t.deepEqualTest(
    new Set(),
    new Set([1]),
    'two inequally sized Sets',
    false,
    false
  );

  t.deepEqualTest(
    new Set([{ a: 1 }, 2]),
    new Set(['2', { a: '1' }]),
    'two loosely equal, strictly inequal Sets',
    true,
    false
  );

  t.deepEqualTest(
    new Set([{ a: 1 }, 2]),
    new Set(['2', { a: 2 }]),
    'two inequal Sets',
    false,
    false
  );

  t.deepEqualTest(
    new Set([null, '', 1, 5, 2, false]),
    new Set([undefined, 0, '5', true, '2', '-000']),
    'more primitive comparisons',
    true,
    false
  );

  t.deepEqualTest(
    new Set([[1]]),
    new Set([['1']]),
    'Sets with object members that are only loosely equal',
    true,
    false
  );

  t.end();
});

test('Set and Map', { skip: !Object.defineProperty || typeof Set !== 'function' || typeof Map !== 'function' }, function (t) {
  t.deepEqualTest(
    new Set(),
    new Map(),
    'Map and Set',
    false,
    false
  );

  var maplikeSet = new Set();
  Object.defineProperty(maplikeSet, 'constructor', { enumerable: false, value: Map });
  maplikeSet.__proto__ = Map.prototype; // eslint-disable-line no-proto
  t.deepEqualTest(
    maplikeSet,
    new Map(),
    'Map-like Set, and Map',
    false,
    false
  );

  t.end();
});

test('WeakSets', { skip: typeof WeakSet !== 'function' }, function (t) {
  t.deepEqualTest(
    new WeakSet([Object, Function]),
    new WeakSet([Function, Object]),
    'two equal WeakSets',
    !weakByIdentity,
    !weakByIdentity
  );

  t.deepEqualTest(
    new WeakSet([Object, Function]),
    new WeakSet([Object]),
    'two inequal WeakSets',
    !weakByIdentity,
    !weakByIdentity
  );

  t.end();
});

test('not equal', function (t) {
  t.deepEqualTest(
    { x: 5, y: [6] },
    { x: 5, y: 6 },
    'two inequal objects are',
    false,
    false
  );

  t.end();
});

test('nested nulls', function (t) {
  t.deepEqualTest(
    [null, null, null],
    [null, null, null],
    'same-length arrays of nulls',
    true,
    true,
    true
  );
  t.end();
});

test('objects with strings vs numbers', function (t) {
  t.deepEqualTest(
    [{ a: 3 }, { b: 4 }],
    [{ a: '3' }, { b: '4' }],
    'objects with equivalent string/number values',
    true,
    false
  );
  t.end();
});

test('non-objects', function (t) {
  t.deepEqualTest(3, 3, 'same numbers', true, true, true);
  t.deepEqualTest('beep', 'beep', 'same strings', true, true, true);
  t.deepEqualTest('3', 3, 'numeric string and number', true, false);
  t.deepEqualTest('3', [3], 'numeric string and array containing number', false, false);
  t.deepEqualTest(3, [3], 'number and array containing number', false, false);

  t.end();
});

test('infinities', function (t) {
  t.deepEqualTest(Infinity, Infinity, '∞ and ∞', true, true, true);
  t.deepEqualTest(-Infinity, -Infinity, '-∞ and -∞', true, true, true);
  t.deepEqualTest(Infinity, -Infinity, '∞ and -∞', false, false);

  t.end();
});

test('arguments class', function (t) {
  function getArgs() {
    return arguments;
  }

  t.deepEqualTest(
    getArgs(1, 2, 3),
    getArgs(1, 2, 3),
    'equivalent arguments objects are equal',
    true,
    true,
    true
  );

  t.deepEqualTest(
    getArgs(1, 2, 3),
    [1, 2, 3],
    'array and arguments with same contents',
    false,
    false
  );

  var args = getArgs();
  var notArgs = tag({ length: 0 }, 'Arguments');
  t.deepEqualTest(
    args,
    notArgs,
    'args and similar arraylike object',
    false,
    false
  );

  t.end();
});

test('Dates', function (t) {
  var d0 = new Date(1387585278000);
  var d1 = new Date('Fri Dec 20 2013 16:21:18 GMT-0800 (PST)');

  t.deepEqualTest(d0, d1, 'two Dates with the same timestamp', true, true);

  d1.a = true;

  t.deepEqualTest(d0, d1, 'two Dates with the same timestamp but different own properties', false, false);

  t.test('overriding `getTime`', { skip: !Object.defineProperty }, function (st) {
    var a = new Date('2000');
    var b = new Date('2000');
    Object.defineProperty(a, 'getTime', { value: function () { return 5; } });
    st.deepEqualTest(a, b, 'two Dates with the same timestamp but one has overridden `getTime`', true, true);
    st.end();
  });

  t.test('fake Date', { skip: !hasProto }, function (st) {
    var a = new Date(2000);
    var b = tag(Object.create(
      a.__proto__, // eslint-disable-line no-proto
      gOPDs(a)
    ), 'Date');

    st.deepEqualTest(
      a,
      b,
      'Date, and fake Date',
      false,
      false
    );

    st.end();
  });

  var a = new Date('2000');
  var b = new Date('2000');
  b.foo = true;
  t.deepEqualTest(
    a,
    b,
    'two identical Dates, one with an extra property',
    false,
    false
  );

  t.deepEqualTest(
    new Date('2000'),
    new Date('2001'),
    'two inequal Dates',
    false,
    false
  );

  t.end();
});

test('buffers', { skip: typeof Buffer !== 'function' }, function (t) {
  /* eslint no-buffer-constructor: 1, new-cap: 1 */
  t.deepEqualTest(
    safeBuffer('xyz'),
    safeBuffer('xyz'),
    'buffers with same contents are equal',
    true,
    true
  );

  t.deepEqualTest(
    safeBuffer('xyz'),
    safeBuffer('xyy'),
    'buffers with same length and different contents are inequal',
    false,
    false
  );

  t.deepEqualTest(
    safeBuffer('xyz'),
    safeBuffer('xy'),
    'buffers with different length are inequal',
    false,
    false
  );

  t.deepEqualTest(
    safeBuffer('abc'),
    safeBuffer('xyz'),
    'buffers with different contents',
    false,
    false
  );

  var emptyBuffer = safeBuffer('');

  t.deepEqualTest(
    emptyBuffer,
    [],
    'empty buffer and empty array',
    false,
    false
  );

  t.test('bufferlikes', { skip: !Object.defineProperty || !hasTypedArrays }, function (st) {
    var fakeBuffer = {
      0: 'a',
      length: 1,
      __proto__: emptyBuffer.__proto__, // eslint-disable-line no-proto
      copy: emptyBuffer.copy,
      slice: emptyBuffer.slice
    };
    Object.defineProperty(fakeBuffer, '0', { enumerable: false });
    Object.defineProperty(fakeBuffer, 'length', { enumerable: false });
    Object.defineProperty(fakeBuffer, 'copy', { enumerable: false });
    Object.defineProperty(fakeBuffer, 'slice', { enumerable: false });

    st.deepEqualTest(
      safeBuffer('a'),
      fakeBuffer,
      'real buffer, and mildly fake buffer',
      false,
      false
    );

    st.test('bufferlike', { skip: buffersAreTypedArrays ? !hasSymbols || !Symbol.toStringTag : false }, function (s2t) {
      var bufferlike = buffersAreTypedArrays ? new Uint8Array() : {};
      Object.defineProperty(bufferlike, 'length', {
        enumerable: false,
        value: bufferlike.length || 0
      });
      Object.defineProperty(bufferlike, 'copy', {
        enumerable: false,
        value: emptyBuffer.copy
      });
      bufferlike.__proto__ = emptyBuffer.__proto__; // eslint-disable-line no-proto

      s2t.deepEqualTest(
        emptyBuffer,
        bufferlike,
        'empty buffer and empty bufferlike',
        true,
        true
      );
      s2t.end();
    });

    st.end();
  });

  t.end();
});

test('Arrays', function (t) {
  var a = [];
  var b = [];
  b.foo = true;

  t.deepEqualTest(
    a,
    b,
    'two identical arrays, one with an extra property',
    false,
    false
  );

  t.end();
});

test('booleans', function (t) {
  t.deepEqualTest(
    true,
    true,
    'trues',
    true,
    true,
    false
  );

  t.deepEqualTest(
    false,
    false,
    'falses',
    true,
    true,
    false
  );

  t.deepEqualTest(
    true,
    false,
    'true and false',
    false,
    false
  );

  t.end();
});

test('booleans and arrays', function (t) {
  t.deepEqualTest(
    true,
    [],
    'true and an empty array',
    false,
    false
  );
  t.deepEqualTest(
    false,
    [],
    'false and an empty array',
    false,
    false
  );
  t.end();
});

test('arrays initiated', function (t) {
  var a0 = [
    undefined,
    null,
    -1,
    0,
    1,
    false,
    true,
    undefined,
    '',
    'abc',
    null,
    undefined
  ];
  var a1 = [
    undefined,
    null,
    -1,
    0,
    1,
    false,
    true,
    undefined,
    '',
    'abc',
    null,
    undefined
  ];

  t.deepEqualTest(
    a0,
    a1,
    'arrays with equal contents are equal',
    true,
    true,
    true
  );
  t.end();
});

test('arrays assigned', function (t) {
  var a0 = [
    undefined,
    null,
    -1,
    0,
    1,
    false,
    true,
    undefined,
    '',
    'abc',
    null,
    undefined
  ];
  var a1 = [];

  a1[0] = undefined;
  a1[1] = null;
  a1[2] = -1;
  a1[3] = 0;
  a1[4] = 1;
  a1[5] = false;
  a1[6] = true;
  a1[7] = undefined;
  a1[8] = '';
  a1[9] = 'abc';
  a1[10] = null;
  a1[11] = undefined;
  a1.length = 12;

  t.deepEqualTest(a0, a1, 'a literal array and an assigned array', true, true);
  t.end();
});

test('arrays push', function (t) {
  var a0 = [
      undefined,
      null,
      -1,
      0,
      1,
      false,
      true,
      undefined,
      '',
      'abc',
      null,
      undefined
    ],
    a1 = [];

  a1.push(undefined);
  a1.push(null);
  a1.push(-1);
  a1.push(0);
  a1.push(1);
  a1.push(false);
  a1.push(true);
  a1.push(undefined);
  a1.push('');
  a1.push('abc');
  a1.push(null);
  a1.push(undefined);
  a1.length = 12;

  t.deepEqualTest(a0, a1, 'a literal array and a pushed array', true, true);
  t.end();
});

// node 22.16 and 24 broke `deepEqual` loosely equating `null` and `undefined` in arrays; 24.14 and 25.6 fixed it
var brokenNullArrays = isNode && process.env.ASSERT && semver.satisfies(process.version, '^22.16 || >= 24 < 24.14 || ^25 < 25.6');
test('null == undefined', function (t) {
  t.deepEqualTest(null, undefined, 'null and undefined', true, false);
  t.deepEqualTest([null], [undefined], '[null] and [undefined]', !brokenNullArrays, false);

  t.end();
});

// node 14 changed `deepEqual` to make two NaNs loosely equal. TODO, semver-major: change deep-equal in the same way.
var isNode14 = isNode && process.env.ASSERT && semver.satisfies(process.version, '>= 14');
test('NaNs', function (t) {
  t.deepEqualTest(
    NaN,
    NaN,
    'two NaNs',
    isNode14,
    true
  );

  t.deepEqualTest(
    { a: NaN },
    { a: NaN },
    'two equiv objects with a NaN value',
    isNode14,
    true
  );

  t.deepEqualTest(NaN, 1, 'NaN and 1', false, false);

  t.end();
});

test('zeroes', function (t) {
  t.deepEqualTest(0, -0, '0 and -0', true, false);

  t.deepEqualTest({ a: 0 }, { a: -0 }, 'two objects with a same-keyed 0/-0 value', true, false);

  t.end();
});

test('Object.create', { skip: !Object.create }, function (t) {
  var a = { a: 'A' };
  var b = Object.create(a);
  b.b = 'B';
  var c = Object.create(a);
  c.b = 'C';

  t.deepEqualTest(
    b,
    c,
    'two objects with the same [[Prototype]] but a different own property',
    false,
    false
  );

  t.end();
});

test('Object.create(null)', { skip: !Object.create }, function (t) {
  t.deepEqualTest(
    Object.create(null),
    Object.create(null),
    'two empty null objects',
    true,
    true,
    true
  );

  t.deepEqualTest(
    Object.create(null, { a: { value: 'b' } }),
    Object.create(null, { a: { value: 'b' } }),
    'two null objects with the same property pair',
    true,
    true,
    true
  );

  t.end();
});

test('regexes vs dates', function (t) {
  var d = new Date(1387585278000);
  var r = /abc/;

  t.deepEqualTest(d, r, 'Date and RegExp', false, false);

  t.end();
});

test('regexen', function (t) {
  t.deepEqualTest(/abc/, /xyz/, 'two different regexes', false, false);
  t.deepEqualTest(/abc/, /abc/, 'two abc regexes', true, true, false);
  t.deepEqualTest(/xyz/, /xyz/, 'two xyz regexes', true, true, false);

  t.test('fake RegExp', { skip: !hasProto }, function (st) {
    var a = /abc/g;
    var b = tag(Object.create(
      a.__proto__, // eslint-disable-line no-proto
      gOPDs(a)
    ), 'RegExp');

    st.deepEqualTest(a, b, 'regex and fake regex', false, false);

    st.end();
  });

  var a = /abc/gi;
  var b = /abc/gi;
  b.foo = true;
  t.deepEqualTest(
    a,
    b,
    'two identical regexes, one with an extra property',
    false,
    false
  );

  var c = /abc/g;
  var d = /abc/i;
  t.deepEqualTest(
    c,
    d,
    'two regexes with the same source but different flags',
    false,
    false
  );

  t.end();
});

test('object literals', function (t) {
  t.deepEqualTest(
    { prototype: 2 },
    { prototype: '2' },
    'two loosely equal, strictly inequal prototype properties',
    true,
    false
  );

  t.end();
});

test('arrays and objects', function (t) {
  t.deepEqualTest([], {}, 'empty array and empty object', false, false);
  t.deepEqualTest([], { length: 0 }, 'empty array and empty arraylike object', false, false);
  t.deepEqualTest([1], { 0: 1 }, 'array and similar object', false, false);

  t.end();
});

test('functions', function (t) {
  function f() {}

  t.deepEqualTest(f, f, 'a function and itself', true, true, true);
  t.deepEqualTest([f], [f], 'a function and itself in an array', true, true, true);

  t.deepEqualTest(function () {}, function () {}, 'two distinct functions', false, false, true);
  t.deepEqualTest([function () {}], [function () {}], 'two distinct functions in an array', false, false, true);

  t.deepEqualTest(f, {}, 'function and object', false, false, true);
  t.deepEqualTest([f], [{}], 'function and object in an array', false, false, true);

  t.end();
});

test('Errors', function (t) {
  t.deepEqualTest(new Error('xyz'), new Error('xyz'), 'two errors of the same type with the same message', true, true, false);
  t.deepEqualTest(new Error('xyz'), new TypeError('xyz'), 'two errors of different types with the same message', false, false);
  t.deepEqualTest(new Error('xyz'), new Error('zyx'), 'two errors of the same type with a different message', false, false);

  t.test('errorlike', { skip: !Object.defineProperty }, function (st) {
    var err = new Error('foo');
    // TODO: add `__proto__` when brand check is available
    var errorlike = tag({ message: err.message, stack: err.stack, name: err.name, constructor: err.constructor }, 'Error');
    Object.defineProperty(errorlike, 'message', { enumerable: false });
    Object.defineProperty(errorlike, 'stack', { enumerable: false });
    Object.defineProperty(errorlike, 'name', { enumerable: false });
    Object.defineProperty(errorlike, 'constructor', { enumerable: false });
    st.notOk(errorlike instanceof Error);
    st.ok(err instanceof Error);
    st.deepEqualTest(
      err,
      errorlike,
      'error, and errorlike object',
      false,
      false
    );

    st.end();
  });

  t.deepEqualTest(
    new Error('a'),
    assign(new Error('a'), { code: 10 }),
    'two otherwise equal errors with different own properties',
    false,
    false
  );

  t.test('fake error', { skip: !process.env.ASSERT || !hasProto }, function (st) {
    var a = tag({
      __proto__: null
    }, 'Error');
    var b = new RangeError('abc');
    b.__proto__ = null; // eslint-disable-line no-proto

    st.deepEqualTest(
      a,
      b,
      'null object faking as an Error, RangeError with null proto',
      false,
      false
    );
    st.end();
  });

  t.end();
});

test('object and null', function (t) {
  t.deepEqualTest(
    {},
    null,
    'null and an object',
    false,
    false
  );

  t.end();
});

test('errors', function (t) {

  t.end();
});

test('error = Object', function (t) {
  t.deepEqualTest(
    new Error('a'),
    { message: 'a' },
    false,
    false
  );

  t.end();
});

// node 22.16 and 24 changed `deepStrictEqual` to compare a Date's constructor, rather than its [[Prototype]]
var datesByConstructor = isNode && process.env.ASSERT && semver.satisfies(process.version, '^22.16 || >= 24');
test('[[Prototypes]]', function (t) {
  function C() {}
  var instance = new C();
  delete instance.constructor;

  t.deepEqualTest({}, instance, 'two identical objects with different [[Prototypes]]', true, false);

  t.test('Dates with different prototypes', { skip: !hasProto }, function (st) {
    var d1 = new Date(0);
    var d2 = new Date(0);

    st.deepEqualTest(d1, d2, 'two dates with the same timestamp', true, true);

    var newProto = {
      __proto__: Date.prototype
    };
    d2.__proto__ = newProto; // eslint-disable-line no-proto
    st.ok(d2 instanceof Date, 'd2 is still a Date instance after tweaking [[Prototype]]');

    st.deepEqualTest(d1, d2, 'two dates with the same timestamp and different [[Prototype]]', true, datesByConstructor);

    st.end();
  });

  t.end();
});

test('toStringTag', { skip: !hasSymbols || !Symbol.toStringTag }, function (t) {
  var o1 = {};
  t.equal(Object.prototype.toString.call(o1), '[object Object]', 'o1: Symbol.toStringTag works');

  var o2 = {};
  t.equal(Object.prototype.toString.call(o2), '[object Object]', 'o2: original Symbol.toStringTag works');

  t.deepEqualTest(o1, o2, 'two normal empty objects', true, true);

  o2[Symbol.toStringTag] = 'jifasnif';
  t.equal(Object.prototype.toString.call(o2), '[object jifasnif]', 'o2: modified Symbol.toStringTag works');

  t.deepEqualTest(o1, o2, 'two normal empty objects with different toStringTags', false, false);

  t.end();
});

test('boxed primitives', function (t) {
  t.deepEqualTest(Object(false), false, 'boxed and primitive `false`', false, false);
  t.deepEqualTest(Object(true), true, 'boxed and primitive `true`', false, false);
  t.deepEqualTest(Object(3), 3, 'boxed and primitive `3`', false, false);
  t.deepEqualTest(Object(NaN), NaN, 'boxed and primitive `NaN`', false, false);
  t.deepEqualTest(Object(''), '', 'boxed and primitive `""`', false, false);
  t.deepEqualTest(Object('str'), 'str', 'boxed and primitive `"str"`', false, false);

  t.deepEqualTest(Object(3), Object(3), 'two boxed `3`s', true, true);
  t.deepEqualTest(Object(3), Object(4), 'boxed `3` and boxed `4`', false, false);
  t.deepEqualTest(Object(NaN), Object(NaN), 'two boxed `NaN`s', true, true);
  t.deepEqualTest(Object(0), Object(-0), 'boxed `0` and boxed `-0`', false, false);
  t.deepEqualTest(Object(true), Object(true), 'two boxed `true`s', true, true);
  t.deepEqualTest(Object(true), Object(false), 'boxed `true` and boxed `false`', false, false);
  t.deepEqualTest(Object('str'), Object('str'), 'two boxed `"str"`s', true, true);
  t.deepEqualTest(Object('str'), Object('other'), 'boxed `"str"` and boxed `"other"`', false, false);
  t.deepEqualTest([Object(3)], [Object(4)], 'boxed numbers that differ, in arrays', false, false);
  t.deepEqualTest({ a: Object(3) }, { a: Object(4) }, 'boxed numbers that differ, in objects', false, false);
  t.deepEqualTest({ a: Object(3) }, { a: Object(3) }, 'boxed numbers that match, in objects', true, true);

  t.test('symbol', { skip: !hasSymbols }, function (st) {
    var s = Symbol('');
    st.deepEqualTest(Object(s), s, 'boxed and primitive `Symbol()`', false, false);
    st.deepEqualTest(Object(s), Object(s), 'two boxes of the same `Symbol()`', true, true);
    st.deepEqualTest(Object(s), Object(Symbol('')), 'boxes of two different symbols', false, false);
    st.end();
  });

  t.test('bigint', { skip: typeof BigInt !== 'function' }, function (st) {
    var hhgtg = BigInt(42);
    st.deepEqualTest(Object(hhgtg), hhgtg, 'boxed and primitive `BigInt(42)`', false, false);
    st.deepEqualTest(Object(hhgtg), Object(BigInt(42)), 'two boxed `BigInt(42)`s', true, true);
    st.deepEqualTest(Object(hhgtg), Object(BigInt(43)), 'boxed `BigInt(42)` and boxed `BigInt(43)`', false, false);
    st.end();
  });

  t.test('`valueOf` is called for boxed primitives', function (st) {
    var a = Object(5);
    a.valueOf = function () { throw new Error('failed'); };
    var b = Object(5);
    b.valueOf = function () { throw new Error('failed'); };

    st.deepEqualTest(a, b, 'two boxed numbers with a thrower valueOf', false, false);

    st.end();
  });

  t.test('an overridden `valueOf` is not used to read the wrapped value', function (st) {
    function valueOf() { return 1; }
    var three = Object(3);
    three.valueOf = valueOf;
    var four = Object(4);
    four.valueOf = valueOf;
    var otherThree = Object(3);
    otherThree.valueOf = valueOf;

    st.deepEqualTest(three, four, 'boxed `3` and boxed `4` sharing an own `valueOf`', false, false);
    st.deepEqualTest(three, otherThree, 'two boxed `3`s sharing an own `valueOf`', true, true);

    st.end();
  });

  t.test('boxed primitives with a different [[Prototype]]', { skip: !hasProto }, function (st) {
    var proto = {
      __proto__: Number.prototype,
      valueOf: function () { return 1; }
    };
    var three = Object(3);
    three.__proto__ = proto; // eslint-disable-line no-proto
    var four = Object(4);
    four.__proto__ = proto; // eslint-disable-line no-proto

    st.deepEqualTest(three, four, 'boxed `3` and boxed `4` sharing a [[Prototype]] that overrides `valueOf`', false, false);
    st.deepEqualTest(three, Object(4), 'boxed `3` with a different [[Prototype]] and boxed `4`', false, false);

    st.end();
  });

  t.test('boxed primitives in Sets', { skip: typeof Set !== 'function' }, function (st) {
    st.deepEqualTest(new Set([Object(3)]), new Set([Object(4)]), 'Sets of boxed `3` and boxed `4`', false, false);
    st.deepEqualTest(new Set([Object(3)]), new Set([Object(3)]), 'Sets of two boxed `3`s', true, true);
    st.deepEqualTest(new Set([Object(true)]), new Set([Object(false)]), 'Sets of boxed `true` and boxed `false`', false, false);

    st.end();
  });

  t.test('boxed primitives in Maps', { skip: typeof Map !== 'function' }, function (st) {
    st.deepEqualTest(new Map([[1, Object(3)]]), new Map([[1, Object(4)]]), 'Maps with boxed `3` and boxed `4` values', false, false);
    st.deepEqualTest(new Map([[1, Object(3)]]), new Map([[1, Object(3)]]), 'Maps with two boxed `3` values', true, true);
    st.deepEqualTest(new Map([[Object(3), 1]]), new Map([[Object(4), 1]]), 'Maps with boxed `3` and boxed `4` keys', false, false);
    st.deepEqualTest(new Map([[Object(3), 1]]), new Map([[Object(3), 1]]), 'Maps with two boxed `3` keys', true, true);

    st.end();
  });

  t.end();
});

test('getters', { skip: !Object.defineProperty }, function (t) {
  var a = {};
  Object.defineProperty(a, 'a', { enumerable: true, get: function () { return 5; } });
  var b = {};
  Object.defineProperty(b, 'a', { enumerable: true, get: function () { return 6; } });

  t.deepEqualTest(a, b, 'two objects with the same getter but producing different values', false, false);

  t.end();
});

var isBrokenNode = isNode && process.env.ASSERT && semver.satisfies(process.version, '<= 13.3.0');
test('fake arrays: extra keys will be tested', { skip: !hasProto || isBrokenNode }, function (t) {
  var a = tag({
    __proto__: Array.prototype,
    0: 1,
    1: 1,
    2: 'broken',
    length: 2
  }, 'Array');
  if (Object.defineProperty) {
    Object.defineProperty(a, 'length', {
      enumerable: false
    });
  }

  t.deepEqualTest(a, [1, 1], 'fake and real array with same contents and [[Prototype]]', false, false);

  var b = tag(/abc/, 'Array');
  b.__proto__ = Array.prototype; // eslint-disable-line no-proto
  b.length = 3;
  if (Object.defineProperty) {
    Object.defineProperty(b, 'length', {
      enumerable: false
    });
  }
  t.deepEqualTest(b, ['a', 'b', 'c'], 'regex faking as array, and array', false, false);

  t.end();
});

test('circular references', function (t) {
  var b = {};
  b.b = b;

  var c = {};
  c.b = c;

  t.deepEqualTest(
    b,
    c,
    'two self-referencing objects',
    true,
    true
  );

  var d = {};
  d.a = 1;
  d.b = d;

  var e = {};
  e.a = 1;
  e.b = e.a;

  t.deepEqualTest(
    d,
    e,
    'two deeply self-referencing objects',
    false,
    false
  );

  var f = { x: { x: {} } };

  var g = {};
  g.x = g;

  t.deepEqualTest(
    f,
    g,
    'a nested object and a self-referencing object',
    false,
    false
  );

  var h = { p: {} };
  h.p.p = h;

  var k = { p: {} };
  k.p.p = k.p;

  t.deepEqualTest(
    h,
    k,
    'cycles back to different ancestors',
    true,
    true
  );

  var selfA = {};
  selfA.self = selfA;
  var selfB = {};
  selfB.self = selfB;

  t.deepEqualTest(
    { self: selfB },
    selfA,
    'an object containing a self-referencing object, and a self-referencing object',
    false,
    false
  );
  t.deepEqualTest(
    { a: { self: selfB }, b: 1 },
    { a: selfA, b: 2 },
    'cycles of different lengths, before a differing property',
    false,
    false
  );

  t.test('failed comparisons inside Sets', { skip: typeof Set !== 'function' }, function (st) {
    function F() {}
    var O = {};

    st.deepEqualTest(
      new Set([[1, F], [2, F]]),
      new Set([[2, O], [1, O]]),
      'a failed trial match does not make a later pair of the same objects equal',
      false,
      false
    );

    var P1 = { v: 1 };
    var C1 = { p: P1 };
    P1.c = C1;
    var Q1 = { v: 2 };
    var C2 = { p: Q1 };
    Q1.c = C2;

    st.deepEqualTest(
      new Set([P1, Q1, C1]),
      new Set([Q1, C2, P1]),
      'a nested match that depended on a failed cyclic match is not reused',
      false,
      false
    );

    st.end();
  });

  t.end();
});

// io.js v2 is the only version where `console.log(b)` below is catchable
var isNodeWhereBufferBreaks = isNode && semver.satisfies(process.version, '< 3');
var isNode06 = isNode && semver.satisfies(process.version, '<= 0.6'); // segfaults in node 0.6, it seems

test('TypedArrays', { skip: !hasTypedArrays }, function (t) {
  t.test('Buffer faked as Uint8Array', { skip: typeof Buffer !== 'function' || !Object.create || !hasProto || isNode06 }, function (st) {
    var a = safeBuffer('test');
    var b = tag(Object.create(
      a.__proto__, // eslint-disable-line no-proto
      assign(gOPDs(a), {
        length: {
          enumerable: false,
          value: 4
        }
      })
    ), 'Uint8Array');

    st.deepEqualTest(
      a,
      b,
      'Buffer and Uint8Array',
      isNodeWhereBufferBreaks,
      isNodeWhereBufferBreaks
    );

    st.end();
  });

  forEach(availableTypedArrays, function (name) {
    t.test(name + 's', function (st) {
      var TA = global[name];
      var isBigInt = name.slice(0, 3) === 'Big';
      var Z = isBigInt ? BigInt : Number;

      st.deepEqualTest(
        new TA([Z(1), Z(2), Z(3)]),
        new TA([Z(1), Z(2), Z(3)]),
        'two ' + name + 's with the same contents',
        true,
        true
      );

      st.deepEqualTest(
        new TA([Z(1), Z(2), Z(3)]),
        new TA([Z(1), Z(2), Z(4)]),
        'two ' + name + 's with different contents',
        false,
        false
      );

      st.end();
    });
  });

  t.test('one TypedArray faking as another', { skip: !hasProto }, function (st) {
    var a = new Uint8Array(10);
    var b = tag(new Int8Array(10), 'Uint8Array');
    b.__proto__ = Uint8Array.prototype; // eslint-disable-line no-proto

    st.deepEqualTest(
      a,
      b,
      'Uint8Array, and Int8Array pretending to be a Uint8Array',
      false,
      false
    );

    st.end();
  });

  t.test('ArrayBuffers', { skip: typeof ArrayBuffer !== 'function' }, function (st) {
    var buffer1 = new ArrayBuffer(8); // initial value of 0's
    var buffer2 = new ArrayBuffer(8); // initial value of 0's

    var view1 = new Int8Array(buffer1);
    var view2 = new Int8Array(buffer2);

    st.deepEqualTest(
      view1,
      view2,
      'Int8Arrays of similar ArrayBuffers',
      true,
      true
    );

    st.deepEqualTest(
      buffer1,
      buffer2,
      'similar ArrayBuffers',
      true,
      true
    );

    for (var i = 0; i < view1.byteLength; i += 1) {
      view1[i] = 9; // change all values to 9's
    }

    st.deepEqualTest(
      view1,
      view2,
      'Int8Arrays of different ArrayBuffers',
      false,
      false
    );

    st.deepEqualTest(
      buffer1,
      buffer2,
      'different ArrayBuffers',
      false,
      false
    );

    // node < 0.11 has a nonconfigurable own byteLength property
    t.test('lies about byteLength', { skip: !('byteLength' in ArrayBuffer.prototype) }, function (s2t) {
      var empty4 = new ArrayBuffer(4);
      var empty6 = new ArrayBuffer(6);
      Object.defineProperty(empty6, 'byteLength', { value: 4 });

      s2t.deepEqualTest(
        empty4,
        empty6,
        'different-length ArrayBuffers, one lying',
        false,
        false
      );
      s2t.end();
    });

    st.end();
  });

  t.test('SharedArrayBuffers', { skip: typeof SharedArrayBuffer !== 'function' }, function (st) {
    var buffer1 = new SharedArrayBuffer(8); // initial value of 0's
    var buffer2 = new SharedArrayBuffer(8); // initial value of 0's

    var view1 = new Int8Array(buffer1);
    var view2 = new Int8Array(buffer2);

    st.deepEqualTest(
      view1,
      view2,
      'Int8Arrays of similar SharedArrayBuffers',
      true,
      true
    );

    st.deepEqualTest(
      buffer1,
      buffer2,
      'similar SharedArrayBuffers',
      true,
      true
    );

    for (var i = 0; i < view1.byteLength; i += 1) {
      view1[i] = 9; // change all values to 9's
    }

    st.deepEqualTest(
      view1,
      view2,
      'Int8Arrays of different SharedArrayBuffers',
      false,
      false
    );

    st.deepEqualTest(
      buffer1,
      buffer2,
      'different SharedArrayBuffers',
      false,
      false
    );

    t.test('lies about byteLength', { skip: !('byteLength' in SharedArrayBuffer.prototype) }, function (s2t) {
      var empty4 = new SharedArrayBuffer(4);
      var empty6 = new SharedArrayBuffer(6);
      Object.defineProperty(empty6, 'byteLength', { value: 4 });

      s2t.deepEqualTest(
        empty4,
        empty6,
        'different-length SharedArrayBuffers, one lying',
        false,
        false
      );
      s2t.end();
    });

    st.end();
  });

  t.test('DataViews', { skip: typeof DataView !== 'function' }, function (st) {
    st.deepEqualTest(
      new DataView(new Uint8Array([1, 2, 3]).buffer),
      new DataView(new Uint8Array([1, 2, 3]).buffer),
      'DataViews with the same contents',
      true,
      true
    );

    st.deepEqualTest(
      new DataView(new Uint8Array([1, 2, 3]).buffer),
      new DataView(new Uint8Array([4, 5, 6]).buffer),
      'DataViews with different contents',
      false,
      false
    );

    st.deepEqualTest(
      new DataView(new ArrayBuffer(2)),
      new DataView(new ArrayBuffer(3)),
      'DataViews with different byte lengths',
      false,
      false
    );

    var bytes = new Uint8Array([1, 2, 1, 2]);

    // node < 0.12 has `byteOffset` (among others) as an own enumerable property on each DataView, so views at different offsets have different keys
    var hasOwnByteOffset = Object.prototype.hasOwnProperty.call(new DataView(new ArrayBuffer(1)), 'byteOffset');

    st.test('at different offsets, with the same contents', { skip: hasOwnByteOffset }, function (s2t) {
      s2t.deepEqualTest(
        new DataView(bytes.buffer, 0, 2),
        new DataView(bytes.buffer, 2, 2),
        'DataViews at different offsets, with the same contents',
        true,
        true
      );

      s2t.end();
    });

    st.deepEqualTest(
      new DataView(bytes.buffer, 0, 2),
      new DataView(bytes.buffer, 1, 2),
      'DataViews at different offsets, with different contents',
      false,
      false
    );

    var withKey = new DataView(new ArrayBuffer(1));
    withKey.foo = 'bar';

    st.deepEqualTest(
      withKey,
      new DataView(new ArrayBuffer(1)),
      'DataViews with the same contents, one with an extra key',
      false,
      false
    );

    st.test('zero-length, over different buffers', { skip: hasOwnByteOffset }, function (s2t) {
      s2t.deepEqualTest(
        new DataView(new ArrayBuffer(4), 4),
        new DataView(new ArrayBuffer(0)),
        'zero-length DataViews over different buffers',
        true,
        true
      );

      s2t.end();
    });

    st.deepEqualTest(
      new DataView(new Uint8Array([1, 2, 3]).buffer),
      new Uint8Array([1, 2, 3]),
      'DataView vs Uint8Array with the same contents',
      false,
      false
    );

    st.deepEqualTest(
      new DataView(new Uint8Array([1, 2, 3]).buffer),
      new Uint8Array([1, 2, 3]).buffer,
      'DataView vs ArrayBuffer with the same contents',
      false,
      false
    );

    st.end();
  });

  t.end();
});

test('Sets with symbols', { skip: !hasSymbols || typeof Set !== 'function' }, function (t) {
  var s1 = Symbol('a');
  var s2 = Symbol('b');

  t.deepEqualTest(
    new Set([s1, 'a', {}]),
    new Set([s2, 'a', {}]),
    'two Sets with different symbols and object values',
    false,
    false
  );

  t.deepEqualTest(
    new Set([s1, {}]),
    new Set([s2, {}]),
    'two inequal Sets with different symbols and objects',
    false,
    false
  );

  t.end();
});

test('Maps with null key, loose prim mismatch', { skip: typeof Map !== 'function' }, function (t) {
  t.deepEqualTest(
    new Map([[null, 1]]),
    new Map([['x', 1]]),
    'Map with null key vs Map with string key',
    false,
    false
  );

  t.end();
});

test('fake buffer objects', { skip: typeof Buffer !== 'function' }, function (t) {
  var fakeBuffer1 = {
    length: 3,
    0: 1,
    1: 2,
    2: 3,
    copy: function () {},
    slice: function () {},
    constructor: { isBuffer: function () { return true; } }
  };
  var fakeBuffer2 = {
    length: 3,
    0: 1,
    1: 2,
    2: 3,
    copy: function () {},
    slice: function () {},
    constructor: { isBuffer: function () { return true; } }
  };

  // node's `assert` also compares their `copy` and `slice` methods, which are different functions
  t.deepEqualTest(
    fakeBuffer1,
    fakeBuffer2,
    'two fake buffers with same contents',
    !process.env.ASSERT,
    !process.env.ASSERT
  );

  var fakeBuffer3 = {
    length: 3,
    0: 1,
    1: 2,
    2: 4,
    copy: function () {},
    slice: function () {},
    constructor: { isBuffer: function () { return true; } }
  };

  t.deepEqualTest(
    fakeBuffer1,
    fakeBuffer3,
    'two fake buffers with different contents',
    false,
    false
  );

  var fakeBuffer4 = {
    length: 2,
    0: 1,
    1: 2,
    copy: function () {},
    slice: function () {},
    constructor: { isBuffer: function () { return true; } }
  };

  t.deepEqualTest(
    fakeBuffer1,
    fakeBuffer4,
    'two fake buffers with different lengths',
    false,
    false
  );

  t.deepEqualTest(
    fakeBuffer1,
    { length: 3, 0: 1, 1: 2, 2: 3 },
    'fake buffer vs plain object',
    false,
    false
  );

  var nonNumericBuffer = {
    length: 1,
    0: 'a',
    copy: function () {},
    slice: function () {},
    constructor: { isBuffer: function () { return true; } }
  };

  t.deepEqualTest(
    nonNumericBuffer,
    fakeBuffer1,
    'fake buffer with non-numeric element vs fake buffer',
    false,
    false
  );

  t.end();
});

test('Sets with loose primitives failing in b iteration', { skip: typeof Set !== 'function' }, function (t) {
  t.deepEqualTest(
    new Set([{}, 1]),
    new Set([{}, '2']),
    'Sets where loose primitive in b does not match any in set from a',
    false,
    false
  );

  t.end();
});

test('Maps with non-matching object keys in b', { skip: typeof Map !== 'function' }, function (t) {
  t.deepEqualTest(
    new Map([[{ a: 1 }, 'x'], [{ b: 2 }, 'y']]),
    new Map([[{ a: 1 }, 'x'], [{ c: 3 }, 'y']]),
    'Maps with different object keys in b',
    false,
    false
  );

  t.end();
});

test('ArrayBuffer vs non-ArrayBuffer', { skip: typeof ArrayBuffer !== 'function' || !hasSymbols || !Symbol.toStringTag }, function (t) {
  t.deepEqualTest(
    new ArrayBuffer(0),
    tag({}, 'ArrayBuffer'),
    'ArrayBuffer vs fake ArrayBuffer',
    false,
    false
  );

  t.end();
});

test('SharedArrayBuffer vs non-SharedArrayBuffer', { skip: typeof SharedArrayBuffer !== 'function' || !hasSymbols || !Symbol.toStringTag }, function (t) {
  t.deepEqualTest(
    new SharedArrayBuffer(0),
    tag({}, 'SharedArrayBuffer'),
    'SharedArrayBuffer vs fake SharedArrayBuffer',
    false,
    false
  );

  t.end();
});

test('DataView vs non-DataView', { skip: typeof DataView !== 'function' || !hasSymbols || !Symbol.toStringTag }, function (t) {
  t.deepEqualTest(
    new DataView(new ArrayBuffer(0)),
    tag({}, 'DataView'),
    'DataView vs fake DataView',
    false,
    false
  );

  t.end();
});

test('fake brands via Symbol.toStringTag', { skip: !hasSymbols || !Symbol.toStringTag || !Object.defineProperty }, function (t) {
  t.deepEqualTest(tag({}, 'Date'), new Date(0), 'object faking as a Date, and a Date', false, false);
  t.deepEqualTest(tag({}, 'Date'), {}, 'object faking as a Date, and an object', false, false);
  t.deepEqualTest(tag({}, 'Date'), tag({}, 'Date'), 'two objects faking as a Date', true, true);

  t.deepEqualTest(tag({ 0: 1 }, 'Array'), [1], 'object faking as an Array, and an array', false, false);
  t.deepEqualTest(tag({ 0: 1 }, 'Array'), tag({ 0: 1 }, 'Array'), 'two objects faking as an Array', true, true);

  // node's assert does not compare arguments-ness when the tags match
  t.test('object faking as an arguments object', { skip: !!process.env.ASSERT }, function (st) {
    st.deepEqualTest(
      tag({ 0: 1 }, 'Arguments'),
      (function () { return arguments; }(1)),
      'object faking as an arguments object, and an arguments object',
      false,
      false
    );
    st.end();
  });
  t.deepEqualTest(tag({ 0: 1 }, 'Arguments'), tag({ 0: 1 }, 'Arguments'), 'two objects faking as an arguments object', true, true);

  t.deepEqualTest(tag({ 0: 'a' }, 'String'), Object('a'), 'object faking as a boxed string, and a boxed string', false, false);
  t.deepEqualTest(tag({ 0: 'a' }, 'String'), tag({ 0: 'a' }, 'String'), 'two objects faking as a boxed string', true, true);
  t.deepEqualTest(tag(Object('a'), 'Object'), tag(Object('b'), 'Object'), 'two different boxed strings faking as objects', false, false);
  t.deepEqualTest(tag(Object('a'), 'Object'), tag({ 0: 'a' }, 'Object'), 'boxed string faking as an object, and an object', false, false);

  t.deepEqualTest(tag(new Date(0), 'Object'), tag(new Date(1), 'Object'), 'two different Dates faking as objects', false, false);
  t.deepEqualTest(tag(new Date(0), 'Object'), tag(new Date(0), 'Object'), 'two same Dates faking as objects', true, true);
  // node's assert is asymmetric here
  t.test('Date faking as an object', { skip: !!process.env.ASSERT }, function (st) {
    st.deepEqualTest(tag(new Date(0), 'Object'), {}, 'Date faking as an object, and an object', false, false);
    st.end();
  });

  t.deepEqualTest(tag(/a/, 'Object'), tag(/b/, 'Object'), 'two different regexes faking as objects', false, false);

  t.test('collections', { skip: typeof Map !== 'function' || typeof Set !== 'function' }, function (st) {
    st.deepEqualTest(tag({}, 'Map'), new Map(), 'object faking as a Map, and a Map', false, false);
    st.deepEqualTest(tag({}, 'Map'), tag({}, 'Map'), 'two objects faking as a Map', true, true);
    st.deepEqualTest(tag(new Set(), 'Map'), new Map(), 'Set faking as a Map, and a Map', false, false);
    st.deepEqualTest(tag(new Set([1]), 'Map'), tag(new Set([2]), 'Map'), 'two different Sets faking as a Map', false, false);
    st.deepEqualTest(tag(new Map([[1, 2]]), 'Object'), tag(new Map([[1, 3]]), 'Object'), 'two different Maps faking as objects', false, false);

    st.end();
  });

  t.test('typed arrays', { skip: !hasTypedArrays }, function (st) {
    st.deepEqualTest(tag({ 0: 1 }, 'Uint8Array'), new Uint8Array([1]), 'object faking as a Uint8Array, and a Uint8Array', false, false);
    st.deepEqualTest(tag({ 0: 1 }, 'Uint8Array'), tag({ 0: 1 }, 'Uint8Array'), 'two objects faking as a Uint8Array', true, true);
    st.deepEqualTest(tag(new Uint8Array([1]), 'Object'), tag(new Uint8Array([2]), 'Object'), 'two different Uint8Arrays faking as objects', false, false);

    st.end();
  });

  t.end();
});

test('builtins with an Object.prototype [[Prototype]]', { skip: !hasProto }, function (t) {
  function swap(obj) {
    var o = obj;
    o.__proto__ = Object.prototype; // eslint-disable-line no-proto
    return o;
  }

  var makers = [
    ['Map', typeof Map === 'function' && function () { return new Map([[{ a: 1 }, 2]]); }],
    ['Set', typeof Set === 'function' && function () { return new Set([{ a: 1 }]); }],
    ['WeakMap', typeof WeakMap === 'function' && function () { return new WeakMap(); }],
    ['WeakSet', typeof WeakSet === 'function' && function () { return new WeakSet(); }],
    ['ArrayBuffer', typeof ArrayBuffer === 'function' && function () { return new ArrayBuffer(2); }],
    ['SharedArrayBuffer', typeof SharedArrayBuffer === 'function' && function () { return new SharedArrayBuffer(2); }],
    ['DataView', typeof DataView === 'function' && function () { return new DataView(new ArrayBuffer(2)); }],
    ['Uint8Array', hasTypedArrays && function () { return new Uint8Array([1, 2]); }],
    ['boxed BigInt', typeof BigInt === 'function' && function () { return Object(BigInt(1)); }],
    ['boxed Number', function () { return Object(1); }],
    ['boxed String', function () { return Object('a'); }],
    ['Date', function () { return new Date(0); }],
    ['RegExp', function () { return /a/; }],
    ['Error', function () { return new Error('a'); }]
  ];

  var nodeChecksBrand = {
    Uint8Array: true,
    'boxed Number': true,
    'boxed String': true,
    Date: true,
    RegExp: true,
    Error: true
  };

  forEach(makers, function (pair) {
    var name = pair[0];
    var make = pair[1];
    t.test(name, { skip: !make }, function (st) {
      // node's assert only checks some brands when the tags differ
      st.test('and an object', { skip: !!process.env.ASSERT && !nodeChecksBrand[name] }, function (s2t) {
        s2t.deepEqualTest(swap(make()), {}, name + ' with Object.prototype as [[Prototype]], and an object', false, false);
        s2t.end();
      });

      st.deepEqualTest(swap(make()), swap(make()), 'two ' + name + 's with Object.prototype as [[Prototype]]', true, true);

      st.end();
    });
  });

  t.end();
});

test('Object.create(Error.prototype)', { skip: !Object.create }, function (t) {
  t.deepEqualTest(Object.create(Error.prototype), Object.create(Error.prototype), 'two objects inheriting from Error.prototype', true, true);
  // node's assert does not check the [[Prototype]] in loose mode
  t.test('and an object', { skip: !!process.env.ASSERT }, function (st) {
    st.deepEqualTest(Object.create(Error.prototype), {}, 'object inheriting from Error.prototype, and an object', false, false);
    st.end();
  });
  t.deepEqualTest(Object.create(Error.prototype), new Error(), 'object inheriting from Error.prototype, and an Error', false, false);

  t.end();
});

test('arrays: proxies, extra keys, and arguments', function (t) {
  t.test('Proxy of an array', { skip: typeof Proxy !== 'function' }, function (st) {
    st.deepEqualTest(new Proxy([1, 2], {}), [1, 2], 'Proxy of an array, and an array', true, true);
    st.deepEqualTest(new Proxy([1, 2], {}), [1, 3], 'Proxy of an array, and a different array', false, false);
    st.deepEqualTest(new Proxy([1], {}), { 0: 1 }, 'Proxy of an array, and an object', false, false);

    st.end();
  });

  var a = [1, 2];
  a.foo = 'bar';
  var b = [1, 2];
  b.foo = 'bar';
  t.deepEqualTest(a, b, 'arrays with the same extra non-index key', true, true);
  t.deepEqualTest(a, [1, 2], 'array with an extra non-index key, and an array', false, false);
  var c = [1, 2];
  c.foo = 'baz';
  t.deepEqualTest(a, c, 'arrays with the same extra non-index key with different values', false, false);

  t.deepEqualTest((function () { return arguments; }(1, 2)), [1, 2], 'arguments object, and an array', false, false);

  t.end();
});

test('functions and objects', function (t) {
  function f() {}
  function g() {}
  g.a = 1;

  t.deepEqualTest(f, function () {}, 'two different functions', false, false, true);
  t.deepEqualTest(g, { a: 1 }, 'function with a property, and an object with the same property', false, false, true);
  t.deepEqualTest({ a: f }, { a: f }, 'objects with the same function', true, true);
  t.deepEqualTest(f, Object(1), 'function and a boxed number', false, false, true);
  t.deepEqualTest(f, [], 'function and an array', false, false, true);

  t.end();
});

test('cross-realm', { skip: !isNode }, function (t) {
  var vm = require('vm'); // eslint-disable-line global-require
  function run(code) { return vm.runInNewContext(code); }

  t.deepEqualTest(run('new Date(0)'), new Date(0), 'cross-realm Dates', true, false);
  t.deepEqualTest(run('new Date(0)'), new Date(1), 'different cross-realm Dates', false, false);
  t.deepEqualTest(run('Object("a")'), Object('a'), 'cross-realm boxed strings', true, false);
  t.deepEqualTest(run('Object("a")'), Object('b'), 'different cross-realm boxed strings', false, false);
  t.deepEqualTest(run('Object(1)'), Object(1), 'cross-realm boxed numbers', true, false);
  t.deepEqualTest(run('({ a: 1 })'), { a: 1 }, 'cross-realm objects', true, false);
  t.deepEqualTest(run('[1]'), [1], 'cross-realm arrays', true, false);
  t.deepEqualTest(run('/a/g'), /a/g, 'cross-realm regexes', true, false);

  t.test('Maps', { skip: typeof Map !== 'function' || run('typeof Map') !== 'function' }, function (st) {
    st.deepEqualTest(run('new Map([[1, 2]])'), new Map([[1, 2]]), 'cross-realm Maps', true, false);
    st.deepEqualTest(run('new Map([[1, 2]])'), new Map([[1, 3]]), 'different cross-realm Maps', false, false);
    st.end();
  });

  t.test('typed arrays', { skip: !hasTypedArrays || run('typeof Uint8Array') !== 'function' }, function (st) {
    st.deepEqualTest(run('new Uint8Array([1, 2])'), new Uint8Array([1, 2]), 'cross-realm Uint8Arrays', true, false);
    st.deepEqualTest(run('new Uint8Array([1, 2])'), new Uint8Array([1, 3]), 'different cross-realm Uint8Arrays', false, false);
    st.end();
  });

  t.end();
});

test('key order and key sets', function (t) {
  function fromKeys(keyList) {
    var obj = {};
    forEach(keyList, function (key) {
      obj[key] = 'value of ' + key;
    });
    return obj;
  }

  t.deepEqualTest(
    { a: 1, b: 2, c: 3 },
    { c: 3, a: 1, b: 2 },
    'small objects with the same keys in different insertion orders',
    true,
    true
  );

  var manyKeys = [];
  for (var i = 0; i < 150; i += 1) {
    manyKeys.push('key' + i);
  }
  t.deepEqualTest(
    fromKeys(manyKeys),
    fromKeys(manyKeys.slice().reverse()),
    'large objects with the same keys in different insertion orders',
    true,
    true
  );
  var rotated = manyKeys.slice(75).concat(manyKeys.slice(0, 75));
  t.deepEqualTest(
    fromKeys(manyKeys),
    fromKeys(rotated),
    'large objects with the same keys, with a common prefix missing',
    true,
    true
  );

  forEach([0, 1, 75, 149], function (index) {
    var otherKeys = manyKeys.slice();
    otherKeys[index] = 'other';
    t.deepEqualTest(
      fromKeys(manyKeys),
      fromKeys(otherKeys),
      'large objects with the same key count, different key at index ' + index,
      false,
      false
    );
    t.deepEqualTest(
      fromKeys(manyKeys),
      fromKeys(otherKeys.slice().reverse()),
      'large objects with the same key count, different key at index ' + index + ', reordered',
      false,
      false
    );
  });

  t.deepEqualTest(
    { x: 1, b: 2, c: 3 },
    { a: 1, b: 2, c: 3 },
    'same key count, different first key',
    false,
    false
  );
  t.deepEqualTest(
    { a: 1, x: 2, c: 3 },
    { a: 1, b: 2, c: 3 },
    'same key count, different middle key',
    false,
    false
  );
  t.deepEqualTest(
    { a: 1, b: 2, x: 3 },
    { a: 1, b: 2, c: 3 },
    'same key count, different last key',
    false,
    false
  );
  t.deepEqualTest(
    { c: 1, a: 2, x: 3 },
    { a: 2, b: 3, c: 1 },
    'same key count, different key, different order',
    false,
    false
  );

  t.deepEqualTest(
    { b: 1, 2: 2, a: 3, 1: 4 },
    { 1: 4, a: 3, 2: 2, b: 1 },
    'integer-like keys mixed with string keys',
    true,
    true
  );
  t.deepEqualTest(
    { 1: 1, a: 2 },
    { 2: 1, a: 2 },
    'different integer-like keys mixed with string keys',
    false,
    false
  );
  t.deepEqualTest(
    { '': 1, a: 2 },
    { a: 2, '': 1 },
    'empty-string key in different orders',
    true,
    true
  );
  t.deepEqualTest(
    { a: undefined, b: 1 },
    { b: 1, c: undefined },
    'undefined-valued keys with different names',
    false,
    false
  );

  t.deepEqualTest(
    { a: 1, b: 2 },
    assign(Object.create ? Object.create({ b: 2 }) : {}, { c: 2, a: 1 }),
    'own key vs inherited key',
    false,
    false
  );

  t.end();
});

test('key sets of arrays and arguments', function (t) {
  t.deepEqualTest(
    [1, , 3], // eslint-disable-line no-sparse-arrays
    [1, , 3], // eslint-disable-line no-sparse-arrays
    'sparse arrays with the same holes',
    true,
    true
  );
  t.deepEqualTest(
    [1, , 3], // eslint-disable-line no-sparse-arrays
    [1, undefined, 3],
    'hole vs explicit undefined',
    false,
    false
  );
  t.deepEqualTest(
    [, ,], // eslint-disable-line no-sparse-arrays
    [undefined, undefined],
    'all holes vs explicit undefineds',
    false,
    false
  );
  t.deepEqualTest(
    [1, ,], // eslint-disable-line no-sparse-arrays
    [1],
    'arrays differing only in a trailing hole',
    false,
    false
  );
  t.deepEqualTest([], new Array(2), 'an empty array and an array of only holes', false, false);
  t.deepEqualTest({ a: [1, ,] }, { a: [1] }, 'nested arrays differing only in a trailing hole', false, false); // eslint-disable-line no-sparse-arrays

  var a = [1, 2];
  a.foo = 1;
  a.bar = 2;
  var b = [1, 2];
  b.bar = 2;
  b.foo = 1;
  t.deepEqualTest(a, b, 'arrays with the same extra keys in different orders', true, true);

  var c = [1, 2];
  c.baz = 1;
  c.bar = 2;
  t.deepEqualTest(a, c, 'arrays with different extra keys', false, false);

  function getArgs() {
    return arguments;
  }
  t.deepEqualTest(getArgs(1, 2), getArgs(1, 2), 'arguments objects', true, true);
  t.deepEqualTest(getArgs(1, 2), getArgs(2, 1), 'arguments objects, different values', false, false);

  t.end();
});

// node's assert gives different results here depending on argument order
test('key sets of a Proxy whose traps disagree', { skip: typeof Proxy !== 'function' || !!process.env.ASSERT }, function (t) {
  var phantom = new Proxy({ a: 1, b: 2 }, {
    getOwnPropertyDescriptor: function (target, key) {
      if (key === 'c') {
        return {
          configurable: true,
          enumerable: true,
          value: 2,
          writable: true
        };
      }
      return Object.getOwnPropertyDescriptor(target, key);
    },
    get: function (target, key) {
      return key === 'c' ? 2 : target[key];
    }
  });

  t.deepEqualTest(
    { a: 1, c: 2 },
    phantom,
    'a key that is only reported by `getOwnPropertyDescriptor` is not one of the keys',
    false,
    false
  );

  t.end();
});

test('key sets with non-enumerable properties', { skip: !Object.defineProperty }, function (t) {
  var a = { a: 1, b: 2 };
  Object.defineProperty(a, 'c', { enumerable: false, value: 3 });
  t.deepEqualTest(
    a,
    { a: 1, b: 2 },
    'a non-enumerable own property on one side is ignored',
    true,
    true
  );

  // node's assert is asymmetric here in some versions
  t.test('enumerable vs non-enumerable own key', { skip: !!process.env.ASSERT }, function (st) {
    var b = { c: 9, b: 2 };
    Object.defineProperty(b, 'a', { enumerable: false, value: 1 });
    st.deepEqualTest(
      { c: 9, a: 1 },
      b,
      'an enumerable key on one side that is a non-enumerable own key on the other',
      false,
      false
    );

    st.end();
  });

  t.end();
});

test('TypedArray views', { skip: !hasTypedArrays }, function (t) {
  var buffer = new ArrayBuffer(16);
  var bytes = new Uint8Array(buffer);
  for (var i = 0; i < bytes.length; i += 1) {
    bytes[i] = i % 4;
  }

  t.deepEqualTest(
    new Uint8Array(buffer, 0, 4),
    new Uint8Array(buffer, 4, 4),
    'views of the same contents at different offsets of one buffer',
    true,
    true
  );
  t.deepEqualTest(
    new Uint8Array(buffer, 0, 4),
    new Uint8Array(buffer, 1, 4),
    'views of different contents at different offsets of one buffer',
    false,
    false
  );
  t.deepEqualTest(
    new Uint8Array(buffer, 0, 4),
    new Uint8Array([0, 1, 2, 3]),
    'a view into a larger buffer, and an array that owns its buffer',
    true,
    true
  );
  t.deepEqualTest(
    new global.Uint16Array(buffer, 2, 2),
    new global.Uint16Array(buffer, 10, 2),
    'multi-byte views at different offsets of one buffer',
    true,
    true
  );
  t.deepEqualTest(
    new Int8Array([1, -1]),
    new Int8Array([1, 1]),
    'signed views with different contents',
    false,
    false
  );

  t.test('BigInt64Array', { skip: typeof BigInt64Array !== 'function' }, function (st) {
    st.deepEqualTest(
      new BigInt64Array([BigInt(1), BigInt(-1)]),
      new BigInt64Array([BigInt(1), BigInt(-1)]),
      'BigInt64Arrays with the same contents',
      true,
      true
    );
    st.deepEqualTest(
      new BigInt64Array([BigInt(1), BigInt(-1)]),
      new BigInt64Array([BigInt(1), BigInt(1)]),
      'BigInt64Arrays with different contents',
      false,
      false
    );

    st.end();
  });

  t.test('floats', function (st) {
    var Float32 = global.Float32Array;
    st.deepEqualTest(new Float32([-0, 1]), new Float32([0, 1]), '`-0` and `0`', true, false);
    st.deepEqualTest(new Float32([1, NaN]), new Float32([1, NaN]), '`NaN`s', false, true);
    st.deepEqualTest(new Float32([NaN, 1]), new Float32([NaN, 2]), '`NaN`s, then different elements', false, false);
    st.deepEqualTest(new Float32([NaN, -0]), new Float32([NaN, 0]), '`NaN`s, then `-0` and `0`', false, false);
    st.deepEqualTest(new Float32([NaN]), new Float32([1]), '`NaN` and a number', false, false);

    var lengthGetter = Object.getPrototypeOf && Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'length');
    // without both, only elements can be compared, and every `NaN` element is the same
    var canCompareBytes = !!require('../bytes') && !!lengthGetter; // eslint-disable-line global-require
    st.test('`NaN`s with different bits', { skip: !canCompareBytes }, function (s2t) {
      var quietNaN = new Float32(new global.Uint32Array([0x7FC00000]).buffer);
      var otherNaN = new Float32(new global.Uint32Array([0x7FC00001]).buffer);
      s2t.ok(isNaN(otherNaN[0]), 'the other bits are a `NaN` too');
      s2t.deepEqualTest(quietNaN, otherNaN, '`NaN`s with different bits', false, false);

      s2t.end();
    });

    st.end();
  });

  t.test('other own properties', function (st) {
    function withProperties(view, properties) {
      return assign(view, properties);
    }
    var short = [1, 2, 3];
    var long = [];
    for (var j = 0; j < 80; j += 1) {
      long[long.length] = j;
    }

    forEach([short, long], function (elements) {
      var name = elements.length + ' elements';
      st.deepEqualTest(
        withProperties(new Uint8Array(elements), { a: 1 }),
        new Uint8Array(elements),
        name + ', and an extra property on one',
        false,
        false
      );
      st.deepEqualTest(
        withProperties(new Uint8Array(elements), { a: 1 }),
        withProperties(new Uint8Array(elements), { a: 1 }),
        name + ', and the same extra property on both',
        true,
        true
      );
      st.deepEqualTest(
        withProperties(new Uint8Array(elements), { a: 1 }),
        withProperties(new Uint8Array(elements), { a: '1' }),
        name + ', and loosely equal extra properties',
        true,
        false
      );
      st.deepEqualTest(
        withProperties(new Uint8Array(elements), { a: 1 }),
        withProperties(new Uint8Array(elements), { b: 1 }),
        name + ', and different extra properties',
        false,
        false
      );
    });

    st.deepEqualTest(
      withProperties(new Uint8Array(short), { a: 1 }),
      withProperties(new Uint8Array([1, 2, 4]), { a: 1 }),
      'the same extra property, and different elements',
      false,
      false
    );

    st.test('Buffers', { skip: !buffersAreTypedArrays }, function (s2t) {
      s2t.deepEqualTest(
        withProperties(safeBuffer([1, 2]), { a: 1 }),
        safeBuffer([1, 2]),
        'an extra property on one',
        false,
        false
      );
      s2t.deepEqualTest(safeBuffer(long), safeBuffer(long), long.length + ' elements, and no extra properties', true, true);
      s2t.deepEqualTest(
        withProperties(safeBuffer(long), { a: 1 }),
        safeBuffer(long),
        long.length + ' elements, and an extra property on one',
        false,
        false
      );

      s2t.end();
    });

    st.test('non-enumerable', { skip: !Object.defineProperty }, function (s2t) {
      var hidden = new Uint8Array(short);
      Object.defineProperty(hidden, 'a', { enumerable: false, value: 1 });
      s2t.deepEqualTest(hidden, new Uint8Array(short), 'a non-enumerable extra property on one', true, true);

      s2t.end();
    });

    st.end();
  });

  t.test('long enough to compare bytes', function (st) {
    var length = 80;
    function filled(TA, offset) {
      var view = new TA(length);
      for (var j = 0; j < length; j += 1) {
        view[j] = j + (offset || 0);
      }
      return view;
    }
    var longBuffer = new ArrayBuffer((length * 2) + 1);
    var longBytes = new Uint8Array(longBuffer);
    for (var k = 0; k < longBytes.length; k += 1) {
      longBytes[k] = k % length;
    }

    st.deepEqualTest(filled(Uint8Array), filled(Uint8Array), 'equal arrays', true, true);
    var differentLast = filled(Uint8Array);
    differentLast[length - 1] = 0;
    st.deepEqualTest(filled(Uint8Array), differentLast, 'arrays differing in their last element', false, false);
    st.deepEqualTest(
      new Uint8Array(longBuffer, 0, length),
      new Uint8Array(longBuffer, length, length),
      'views of the same contents at different offsets of one buffer',
      true,
      true
    );
    st.deepEqualTest(
      new Uint8Array(longBuffer, 0, length),
      new Uint8Array(longBuffer, 1, length),
      'views of different contents at different offsets of one buffer',
      false,
      false
    );
    st.deepEqualTest(filled(global.Uint16Array), filled(global.Uint16Array), 'equal multi-byte arrays', true, true);
    st.deepEqualTest(filled(Int8Array, -40), filled(Int8Array, -39), 'signed arrays with different contents', false, false);

    st.deepEqualTest(filled(global.Float64Array), filled(global.Float64Array), 'equal float arrays', true, true);
    st.deepEqualTest(filled(global.Float64Array), filled(global.Float64Array, 0.5), 'different float arrays', false, false);

    var negativeZero = filled(global.Float64Array);
    negativeZero[0] = -0;
    st.deepEqualTest(negativeZero, filled(global.Float64Array), 'float arrays differing in `-0` and `0`', true, false);
    var nanA = filled(global.Float64Array);
    var nanB = filled(global.Float64Array);
    nanA[length - 1] = NaN;
    nanB[length - 1] = NaN;
    st.deepEqualTest(nanA, nanB, 'float arrays with `NaN` in the same place', false, true);

    st.test('with a shadowed `length`', { skip: !Object.defineProperty }, function (s2t) {
      var shadowedA = filled(Uint8Array);
      var shadowedB = filled(Uint8Array);
      Object.defineProperty(shadowedA, 'length', { value: length });
      Object.defineProperty(shadowedB, 'length', { value: length });
      s2t.deepEqualTest(shadowedA, shadowedB, 'equal arrays', true, true);

      s2t.end();
    });

    st.end();
  });

  t.test('detached buffers', { skip: typeof ArrayBuffer.prototype.transfer !== 'function' }, function (st) {
    function detached(TA) {
      var view = new TA(4);
      view.buffer.transfer();
      return view;
    }

    st.deepEqualTest(
      detached(Uint8Array),
      detached(Uint8Array),
      'two arrays with detached buffers',
      true,
      true
    );
    st.deepEqualTest(
      detached(Uint8Array),
      new Uint8Array(0),
      'an array with a detached buffer, and an empty array',
      true,
      true
    );

    st.end();
  });

  t.end();
});

test('Sets and Maps of objects in different orders', { skip: typeof Map !== 'function' || typeof Set !== 'function' }, function (t) {
  function items(offset) {
    var out = [];
    for (var i = 0; i < 5; i++) {
      out.push({ id: i + offset });
    }
    return out;
  }
  function entries(keyObjects) {
    var out = [];
    for (var i = 0; i < keyObjects.length; i++) {
      out.push([keyObjects[i], keyObjects[i].id]);
    }
    return out;
  }

  t.deepEqualTest(new Set(items(0)), new Set(items(0).reverse()), 'reversed Sets', true, true);
  t.deepEqualTest(
    new Set(items(0)),
    new Set([items(0)[2], items(0)[0], items(0)[4], items(0)[1], items(0)[3]]),
    'shuffled Sets',
    true,
    true
  );
  t.deepEqualTest(new Set(items(0)), new Set(items(1).reverse()), 'reversed Sets with one differing member', false, false);

  var shared = items(0);
  t.deepEqualTest(
    new Set(shared.concat(items(10))),
    new Set(items(10).reverse().concat(shared.slice().reverse())),
    'Sets sharing some members',
    true,
    true
  );
  t.deepEqualTest(
    new Set(shared.concat({ id: 10 })),
    new Set(shared.slice().reverse().concat({ id: 11 })),
    'Sets sharing all but one member, which differs',
    false,
    false
  );

  t.deepEqualTest(new Set([{}]), new Set([1]), 'a Set with an object, and a Set with a primitive', false, false);

  t.deepEqualTest(new Map(entries(items(0))), new Map(entries(items(0).reverse())), 'reversed Maps with object keys', true, true);
  t.deepEqualTest(new Map(entries(items(0))), new Map(entries(items(1).reverse())), 'reversed Maps with one differing object key', false, false);

  var key = { id: 'shared' };
  var otherKey = { id: 'other shared' };
  t.deepEqualTest(
    new Map([[key, 0], [otherKey, 1]].concat(entries(items(0)))),
    new Map(entries(items(0).reverse()).concat([[otherKey, 1], [key, 0]])),
    'Maps sharing object keys with equal values',
    true,
    true
  );
  t.deepEqualTest(
    new Map([[key, 0]].concat(entries(items(0)))),
    new Map(entries(items(0).reverse()).concat([[key, 1]])),
    'Maps sharing an object key with different values',
    false,
    false
  );

  var k1 = {};
  var k2 = {};
  t.deepEqualTest(
    new Map([[key, 0], [k1, 1], [k2, 2]]),
    new Map([[key, 0], [k1, 2], [k2, 1]]),
    'Maps whose shared object keys have swapped values, among equal keys',
    true,
    true
  );

  var zeroKey = ['0'];
  t.deepEqualTest(
    new Map([[zeroKey, ''], [[''], '']]),
    new Map([[[0], 0], [zeroKey, '']]),
    'Maps sharing an object key, whose other keys only match loosely in a different pairing',
    false,
    false
  );

  t.deepEqualTest(
    new Set(items(0)),
    new Set(items(0).slice(1).concat(items(0)[0])),
    'rotated Sets',
    true,
    true
  );
  t.deepEqualTest(
    new Set(items(0)),
    new Set([items(0)[1], items(0)[0], items(0)[3], items(0)[2], items(0)[4]]),
    'Sets with adjacent pairs swapped',
    true,
    true
  );

  t.test('a member that adds to its Set while being compared', { skip: !Object.defineProperty || !!process.env.ASSERT }, function (st) {
    var deepEqual = require('../'); // eslint-disable-line global-require
    var b = new Set();
    var member = {};
    Object.defineProperty(member, 'x', {
      enumerable: true,
      get: function () {
        b.add({ x: 1 });
        return 1;
      }
    });
    b.add(member);

    st.equal(deepEqual(new Set([{ x: 1 }]), b, { strict: true }), false, 'the added member has no counterpart');

    st.end();
  });

  t.end();
});

test('Proxies of TypedArrays', { skip: typeof Proxy !== 'function' || !hasTypedArrays }, function (t) {
  t.deepEqualTest(
    new Proxy(new Uint8Array([1, 2]), {}),
    new Proxy(new Uint8Array([1, 2]), {}),
    'two Proxies of equal TypedArrays',
    true,
    true
  );
  t.deepEqualTest(
    new Proxy(new Uint8Array([1, 2]), {}),
    new Proxy(new Uint8Array([1, 3]), {}),
    'two Proxies of different TypedArrays',
    false,
    false
  );
  t.deepEqualTest(
    new Proxy(new Uint8Array([1, 2]), {}),
    new Uint8Array([1, 2]),
    'a Proxy of a TypedArray, and an equal TypedArray',
    false,
    false
  );

  t.test('of Buffers', { skip: typeof Buffer !== 'function' || typeof Buffer.from !== 'function' || Buffer.from === Uint8Array.from }, function (st) {
    st.deepEqualTest(
      new Proxy(Buffer.from([1, 2]), {}),
      new Proxy(Buffer.from([1, 2]), {}),
      'two Proxies of equal Buffers',
      true,
      true
    );

    st.end();
  });

  t.end();
});

test('deeply nested objects, and cycles deep within them', function (t) {
  function chain(length, cycleTo) {
    var nodes = [{ label: 0 }];
    for (var i = 1; i < length; i++) {
      nodes[i] = { label: i % 10 };
      nodes[i - 1].next = nodes[i];
    }
    if (typeof cycleTo === 'number') {
      nodes[length - 1].next = nodes[cycleTo];
    }
    return nodes[0];
  }

  t.deepEqualTest(chain(30), chain(30), 'equal deep chains', true, true);
  t.deepEqualTest(chain(30), chain(31), 'deep chains of different lengths', false, false);
  t.deepEqualTest(chain(30, 20), chain(30, 20), 'deep chains with the same deep cycle', true, true);
  t.deepEqualTest(chain(30, 20), chain(30, 10), 'deep chains with deep cycles that unroll to the same structure', true, true);
  t.deepEqualTest(chain(30, 20), chain(31, 20), 'deep chains where only one has cycled back by the same depth', false, false);
  t.deepEqualTest(chain(30, 2), chain(30, 2), 'deep chains with the same shallow cycle', true, true);

  t.end();
});
