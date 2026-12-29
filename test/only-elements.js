'use strict';

/* globals Float64Array */

var test = require('tape');
var util = require('util');
var hasSymbols = require('has-symbols')();

var hasOnlyElements = require('../only-elements');
var browserHasOnlyElements = require('../only-elements.browser');

test('hasOnlyElements', { skip: !hasOnlyElements }, function (t) {
  t.equal(hasOnlyElements(new Uint8Array([1, 2]), 'Uint8Array'), true, 'a TypedArray with only elements');
  t.equal(hasOnlyElements(new Uint8Array(0), 'Uint8Array'), true, 'an empty TypedArray');
  t.equal(hasOnlyElements(new Float64Array([NaN, -0]), 'Float64Array'), true, 'a float TypedArray with `NaN` and `-0`');

  var buffer = new ArrayBuffer(8);
  t.equal(hasOnlyElements(new Uint8Array(buffer, 2, 4), 'Uint8Array'), true, 'a view into part of a buffer');

  var extra = new Uint8Array([1, 2]);
  extra.a = 1;
  t.equal(hasOnlyElements(extra, 'Uint8Array'), false, 'a TypedArray with another enumerable property');

  t.test('a non-enumerable property', function (st) {
    var hidden = new Uint8Array([1, 2]);
    Object.defineProperty(hidden, 'a', { enumerable: false, value: 1 });
    st.equal(hasOnlyElements(hidden, 'Uint8Array'), true, 'is ignored, like `Object.keys` does');

    st.end();
  });

  t.test('a Symbol property', { skip: !hasSymbols }, function (st) {
    var symbolic = new Uint8Array([1, 2]);
    symbolic[Symbol('a')] = 1;
    st.equal(hasOnlyElements(symbolic, 'Uint8Array'), false, 'is not only elements, so the keys are listed instead');

    st.end();
  });

  t.test('Buffers', { skip: typeof Buffer !== 'function' || !(Buffer.prototype instanceof Uint8Array) }, function (st) {
    st.equal(hasOnlyElements(Buffer.from([1, 2]), 'Uint8Array'), true, 'a Buffer with only elements');

    var extraBuffer = Buffer.from([1, 2]);
    extraBuffer.a = 1;
    st.equal(hasOnlyElements(extraBuffer, 'Uint8Array'), false, 'a Buffer with another enumerable property');

    st.end();
  });

  t.test('a changed [[Prototype]]', function (st) {
    var swapped = new Uint8Array([1, 2]);
    Object.setPrototypeOf(swapped, null);
    st.equal(hasOnlyElements(swapped, 'Uint8Array'), true, 'is matched by the copy');

    st.end();
  });

  t.end();
});

test('hasOnlyElements: without `util.isDeepStrictEqual`', { skip: !hasOnlyElements }, function (t) {
  var modulePath = require.resolve('../only-elements');
  var original = util.isDeepStrictEqual;

  delete require.cache[modulePath];
  util.isDeepStrictEqual = undefined;
  try {
    t.equal(require('../only-elements'), null, 'is `null`, so keys are listed instead'); // eslint-disable-line global-require
  } finally {
    util.isDeepStrictEqual = original;
    delete require.cache[modulePath];
  }

  t.end();
});

test('hasOnlyElements: browser', function (t) {
  t.equal(browserHasOnlyElements, null, 'is `null`, so keys are listed instead');

  t.end();
});
