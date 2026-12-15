'use strict';

var assign = require('object.assign');
var callBound = require('call-bound');
var dataViewBuffer = require('data-view-buffer');
var dataViewByteLength = require('data-view-byte-length');
var dataViewByteOffset = require('data-view-byte-offset');
var flags = require('regexp.prototype.flags');
var GetIntrinsic = require('get-intrinsic');
var getIterator = require('es-get-iterator');
var getSideChannel = require('side-channel');
var hasToStringTag = require('has-tostringtag/shams')();
var is = require('object-is');
var brands = require('./brands');
var isArguments = brands.isArguments;
var isArray = require('isarray');
var isArrayBuffer = brands.isArrayBuffer;
var isDataView = brands.isDataView;
var isDate = brands.isDate;
var isRegex = require('is-regex');
var isSharedArrayBuffer = brands.isSharedArrayBuffer;
var objectKeys = require('object-keys');
var unboxPrimitive = require('unbox-primitive');
var whichBoxedPrimitive = brands.whichBoxedPrimitive;
var whichCollection = brands.whichCollection;
var whichTypedArray = brands.whichTypedArray;
var byteLength = require('array-buffer-byte-length');
var bytesEqual = require('./bytes');

var sabByteLength = callBound('SharedArrayBuffer.prototype.byteLength', true);
var $typedArrayLength = callBound('%TypedArray.prototype.length%', true);

// below about this many elements, comparing them in a loop is faster than creating the `Buffer`s to compare natively
var minBytesEqualLength = 64;

// `-0`/`0` and `NaN`s mean that float elements can be `===` with different bytes, or the same bytes without being `===`
var floatArrays = {
  Float16Array: true,
  Float32Array: true,
  Float64Array: true
};

var $getTime = callBound('Date.prototype.getTime');
var gPO = Object.getPrototypeOf;
var $objToString = callBound('Object.prototype.toString');

var $Set = GetIntrinsic('%Set%', true);
var $mapHas = callBound('Map.prototype.has', true);
var $mapGet = callBound('Map.prototype.get', true);
var $mapSize = callBound('Map.prototype.size', true);
var $setAdd = callBound('Set.prototype.add', true);
var $setDelete = callBound('Set.prototype.delete', true);
var $setHas = callBound('Set.prototype.has', true);
var $setSize = callBound('Set.prototype.size', true);

// absent in node < 0.12, which has typed arrays; never throws, and sees through cross-realm and [[Prototype]]-swapped views
var $isView = GetIntrinsic('%ArrayBuffer.isView%', true);

var $toStringTag = hasToStringTag && Symbol.toStringTag;

// in ES3 engines, `is-arguments` falls back to a duck-typing check that any object can pass
var supportsStandardArguments = $objToString((function () { return arguments; }())) === '[object Arguments]';

/*
 * When an object has no string Symbol.toStringTag, Object.prototype.toString reports its builtinTag
 * (ES2015+ Object.prototype.toString; [[Class]] in ES5), which proves the presence or absence of these internal slots.
 * Objects with one of these tags can not have the internal slots of any other brand checked in `objEquiv`.
 */
var builtinTags = {
  '[object Arguments]': true,
  '[object Array]': true,
  '[object Boolean]': true,
  '[object Date]': true,
  '[object Error]': true,
  '[object Number]': true,
  '[object RegExp]': true,
  '[object String]': true
};

var boxedTags = {
  '[object BigInt]': true,
  '[object Boolean]': true,
  '[object Number]': true,
  '[object String]': true,
  '[object Symbol]': true
};

var collectionTags = {
  '[object Map]': true,
  '[object Set]': true,
  '[object WeakMap]': true,
  '[object WeakSet]': true
};

function isTagged(obj) {
  return !!$toStringTag && typeof obj[$toStringTag] === 'string';
}

// equivalent to `whichBoxedPrimitive`, for a non-null object, but avoids its throwing brand checks when the tag rules them out
function whichBoxed(obj, tag, tagged) {
  if (tagged || boxedTags[tag]) {
    return whichBoxedPrimitive(obj);
  }
  /*
   * an untagged String, Number, or Boolean object has that builtinTag, and `is-symbol` requires `[object Symbol]`,
   * but a BigInt object, like an ordinary object, has the builtinTag `[object Object]`
   */
  if (tag === '[object Object]' && whichBoxedPrimitive(obj) === 'BigInt') {
    return 'BigInt';
  }
  return void undefined;
}

// taken from https://github.com/browserify/commonjs-assert/blob/bba838e9ba9e28edf3127ce6974624208502f6bc/internal/util/comparisons.js#L401-L414
function setHasEqualElement(set, val1, opts, channel) {
  var i = getIterator(set);
  var result;
  while ((result = i.next()) && !result.done) {
    if (internalDeepEqual(val1, result.value, opts, channel)) { // eslint-disable-line no-use-before-define
      // Remove the matching element to make sure we do not check that again.
      $setDelete(set, result.value);
      return true;
    }
  }

  return false;
}

// taken from https://github.com/browserify/commonjs-assert/blob/bba838e9ba9e28edf3127ce6974624208502f6bc/internal/util/comparisons.js#L416-L439
function findLooseMatchingPrimitives(prim) {
  if (typeof prim === 'undefined') {
    return null;
  }
  if (typeof prim === 'object') { // Only pass in null as object!
    return void 0;
  }
  if (typeof prim === 'symbol') {
    return false;
  }
  if (typeof prim === 'string' || typeof prim === 'number') {
    // Loose equal entries exist only if the string is possible to convert to a regular number and not NaN.
    return +prim === +prim; // eslint-disable-line no-implicit-coercion
  }
  return true;
}

// taken from https://github.com/browserify/commonjs-assert/blob/bba838e9ba9e28edf3127ce6974624208502f6bc/internal/util/comparisons.js#L449-L460
function mapMightHaveLoosePrim(a, b, prim, item, opts, channel) {
  var altValue = findLooseMatchingPrimitives(prim);
  if (altValue != null) {
    return altValue;
  }
  var curB = $mapGet(b, altValue);
  var looseOpts = assign({}, opts, { strict: false });
  if (
    (typeof curB === 'undefined' && !$mapHas(b, altValue))
    // eslint-disable-next-line no-use-before-define
    || !internalDeepEqual(item, curB, looseOpts, channel)
  ) {
    return false;
  }
  // eslint-disable-next-line no-use-before-define
  return !$mapHas(a, altValue) && internalDeepEqual(item, curB, looseOpts, channel);
}

// taken from https://github.com/browserify/commonjs-assert/blob/bba838e9ba9e28edf3127ce6974624208502f6bc/internal/util/comparisons.js#L441-L447
function setMightHaveLoosePrim(a, b, prim) {
  var altValue = findLooseMatchingPrimitives(prim);
  if (altValue != null) {
    return altValue;
  }

  return $setHas(b, altValue) && !$setHas(a, altValue);
}

// taken from https://github.com/browserify/commonjs-assert/blob/bba838e9ba9e28edf3127ce6974624208502f6bc/internal/util/comparisons.js#L518-L533
function mapHasEqualEntry(set, map, key1, item1, opts, channel) {
  var i = getIterator(set);
  var result;
  var key2;
  while ((result = i.next()) && !result.done) {
    key2 = result.value;
    if (
      // eslint-disable-next-line no-use-before-define
      internalDeepEqual(key1, key2, opts, channel)
      // eslint-disable-next-line no-use-before-define
      && internalDeepEqual(item1, $mapGet(map, key2), opts, channel)
    ) {
      $setDelete(set, key2);
      return true;
    }
  }

  return false;
}

function isPrimitive(x) {
  return x == null || (typeof x !== 'object' && typeof x !== 'function');
}

function internalDeepEqual(actual, expected, options, channel) {
  var opts = options || {};

  // 7.1. All identical values are equivalent, as determined by ===.
  if (actual === expected) {
    return !opts.strict || actual !== 0 || 1 / actual === 1 / expected;
  }

  var actualIsPrimitive = isPrimitive(actual);
  var expectedIsPrimitive = isPrimitive(expected);
  if (actualIsPrimitive || expectedIsPrimitive) {
    // a primitive is never equivalent to an object, including a boxed primitive
    return actualIsPrimitive && expectedIsPrimitive && (opts.strict ? is(actual, expected) : actual == expected); // eslint-disable-line eqeqeq
  }

  var actualTag;
  var expectedTag;
  var untagged;
  var actualBoxed;
  var expectedBoxed;
  if (typeof actual === 'function' || typeof expected === 'function') {
    actualBoxed = whichBoxedPrimitive(actual);
    expectedBoxed = whichBoxedPrimitive(expected);
    if (actualBoxed !== expectedBoxed) {
      return false;
    }
    // 7.3. Other pairs that do not both pass typeof value == 'object', equivalence is determined by ==.
    if (typeof actual !== 'object' && typeof expected !== 'object') {
      return opts.strict ? is(actual, expected) : actual == expected; // eslint-disable-line eqeqeq
    }
  } else {
    actualTag = $objToString(actual);
    var actualTagged = isTagged(actual);
    expectedTag = $objToString(expected);
    var expectedTagged = isTagged(expected);
    untagged = !actualTagged && !expectedTagged;

    actualBoxed = whichBoxed(actual, actualTag, actualTagged);
    expectedBoxed = whichBoxed(expected, expectedTag, expectedTagged);
    if (actualBoxed !== expectedBoxed) {
      return false;
    }
    // two boxed primitives of the same kind are equal only if the primitives they wrap are the same
    if (actualBoxed && !is(unboxPrimitive(actual), unboxPrimitive(expected))) { return false; }
  }

  /*
   * 7.4. For all other Object pairs, including Array objects, equivalence is
   * determined by having the same number of owned properties (as verified
   * with Object.prototype.hasOwnProperty.call), the same set of keys
   * (although not necessarily the same order), equivalent values for every
   * corresponding key, and an identical 'prototype' property. Note: this
   * accounts for both named and indexed properties on Arrays.
   */
  // see https://github.com/nodejs/node/commit/d3aafd02efd3a403d646a3044adcf14e63a88d32 for memos/channel inspiration

  var hasActual = channel.has(actual);
  var hasExpected = channel.has(expected);
  var sentinel;
  if (hasActual && hasExpected) {
    if (channel.get(actual) === channel.get(expected)) {
      return true;
    }
  } else {
    sentinel = {};
  }
  if (!hasActual) { channel.set(actual, sentinel); }
  if (!hasExpected) { channel.set(expected, sentinel); }

  // eslint-disable-next-line no-use-before-define
  var result = objEquiv(actual, expected, opts, channel, actualTag, expectedTag, untagged);

  // only track the current path, so a failed trial comparison (eg, while searching a Set) can't leave a stale match behind
  if (!hasActual) { channel['delete'](actual); }
  if (!hasExpected) { channel['delete'](expected); }

  return result;
}

function isBuffer(x) {
  if (!x || typeof x !== 'object' || typeof x.length !== 'number') {
    return false;
  }
  if (typeof x.copy !== 'function' || typeof x.slice !== 'function') {
    return false;
  }
  if (x.length > 0 && typeof x[0] !== 'number') {
    return false;
  }

  return !!(x.constructor && x.constructor.isBuffer && x.constructor.isBuffer(x));
}

function setEquiv(a, b, opts, channel) {
  if ($setSize(a) !== $setSize(b)) {
    return false;
  }
  var iA = getIterator(a);
  var iB = getIterator(b);
  var resultA;
  var resultB;
  var set;
  while ((resultA = iA.next()) && !resultA.done) {
    if (resultA.value && typeof resultA.value === 'object') {
      if (!set) { set = new $Set(); }
      $setAdd(set, resultA.value);
    } else if (!$setHas(b, resultA.value)) {
      if (opts.strict) { return false; }
      if (!setMightHaveLoosePrim(a, b, resultA.value)) {
        return false;
      }
      if (!set) { set = new $Set(); }
      $setAdd(set, resultA.value);
    }
  }
  if (set) {
    while ((resultB = iB.next()) && !resultB.done) {
      // We have to check if a primitive value is already matching and only if it's not, go hunting for it.
      if (resultB.value && typeof resultB.value === 'object') {
        if (!setHasEqualElement(set, resultB.value, opts, channel)) {
          return false;
        }
      } else if (
        !opts.strict
        && !$setHas(a, resultB.value)
        && !setHasEqualElement(set, resultB.value, opts, channel)
      ) {
        return false;
      }
    }
    return $setSize(set) === 0;
  }
  return true;
}

function mapEquiv(a, b, opts, channel) {
  if ($mapSize(a) !== $mapSize(b)) {
    return false;
  }
  var iA = getIterator(a);
  var iB = getIterator(b);
  var resultA;
  var resultB;
  var set;
  var key;
  var item1;
  var item2;
  while ((resultA = iA.next()) && !resultA.done) {
    key = resultA.value[0];
    item1 = resultA.value[1];
    if (key && typeof key === 'object') {
      if (!set) { set = new $Set(); }
      $setAdd(set, key);
    } else {
      item2 = $mapGet(b, key);
      if ((typeof item2 === 'undefined' && !$mapHas(b, key)) || !internalDeepEqual(item1, item2, opts, channel)) {
        if (opts.strict) {
          return false;
        }
        if (!mapMightHaveLoosePrim(a, b, key, item1, opts, channel)) {
          return false;
        }
        if (!set) { set = new $Set(); }
        $setAdd(set, key);
      }
    }
  }

  if (set) {
    while ((resultB = iB.next()) && !resultB.done) {
      key = resultB.value[0];
      item2 = resultB.value[1];
      if (key && typeof key === 'object') {
        if (!mapHasEqualEntry(set, a, key, item2, opts, channel)) {
          return false;
        }
      } else if (
        !opts.strict
        && (!a.has(key) || !internalDeepEqual($mapGet(a, key), item2, opts, channel))
        && !mapHasEqualEntry(set, a, key, item2, assign({}, opts, { strict: false }), channel)
      ) {
        return false;
      }
    }
    return $setSize(set) === 0;
  }
  return true;
}

function dataViewBytes(view) {
  return new Uint8Array(dataViewBuffer(view), dataViewByteOffset(view), dataViewByteLength(view));
}

var maxSearchedTail = 64;

// ka and kb are the same length, with no duplicates; returns whether they contain the same keys
function sameKeys(ka, kb) {
  var i, j, k;
  // usually the keys are in the same order
  for (i = 0; i < ka.length && ka[i] === kb[i]; i++) {} // eslint-disable-line no-empty
  if (i === ka.length) { return true; }
  // the prefixes match, so only the remaining tails need comparing
  if (ka.length - i <= maxSearchedTail) {
    // for short tails, searching is cheaper than copying and sorting; with no duplicates, finding every key suffices
    for (j = i; j < ka.length; j++) {
      for (k = i; k < kb.length && ka[j] !== kb[k]; k++) {} // eslint-disable-line no-empty
      if (k === kb.length) { return false; }
    }
    return true;
  }
  var restA = ka.slice(i).sort();
  var restB = kb.slice(i).sort();
  for (j = restA.length - 1; j >= 0; j--) {
    if (restA[j] !== restB[j]) { return false; }
  }
  return true;
}

function objEquiv(a, b, opts, channel, aTag, bTag, untagged) {
  /* eslint max-statements: [2, 125], max-lines-per-function: [2, 160], max-depth: [2, 5], max-lines: [2, 580], complexity: [2, 90], max-params: [2, 7] */
  var i, key;

  if (typeof a !== typeof b) { return false; }
  if (a == null || b == null) { return false; }

  if (aTag !== bTag) { return false; }

  // below, each skipped brand check is one that is proven to return false for both `a` and `b`
  var hasBuiltinSlots = untagged && builtinTags[aTag] === true;
  var bothViews = !!$isView && $isView(a) && $isView(b);
  var eitherMaybeView = !$isView || $isView(a) || $isView(b);

  var aCollection;
  var bCollection;
  var collectionsKnown = false;
  if (collectionTags[aTag] === true) {
    aCollection = whichCollection(a);
    bCollection = whichCollection(b);
    collectionsKnown = true;
  }
  var bothSameCollection = collectionsKnown && !!aCollection && aCollection === bCollection;

  if (!supportsStandardArguments || !untagged || aTag === '[object Arguments]') {
    if (isArguments(a) !== isArguments(b)) { return false; }
  }

  var aIsArray = isArray(a);
  var bIsArray = isArray(b);
  if (aIsArray !== bIsArray) { return false; }

  // TODO: replace when a cross-realm brand check is available
  var aIsError = a instanceof Error;
  var bIsError = b instanceof Error;
  if (aIsError !== bIsError) { return false; }
  if (aIsError || bIsError) {
    if (a.name !== b.name || a.message !== b.message) { return false; }
  }

  if (!untagged || aTag === '[object RegExp]') {
    var aIsRegex = isRegex(a);
    var bIsRegex = isRegex(b);
    if (aIsRegex !== bIsRegex) { return false; }
    if ((aIsRegex || bIsRegex) && (a.source !== b.source || flags(a) !== flags(b))) {
      return false;
    }
  }

  if ((!untagged || aTag === '[object Date]') && !bothViews && !bothSameCollection) {
    var aIsDate = isDate(a);
    var bIsDate = isDate(b);
    if (aIsDate !== bIsDate) { return false; }
    if (aIsDate || bIsDate) { // && would work too, because both are true or both false here
      if ($getTime(a) !== $getTime(b)) { return false; }
    }
  }
  if (opts.strict && gPO && gPO(a) !== gPO(b)) { return false; }

  if (eitherMaybeView) {
    var aWhich = whichTypedArray(a);
    var bWhich = whichTypedArray(b);
    if (aWhich !== bWhich) {
      return false;
    }
    if (aWhich || bWhich) { // && would work too, because both are true or both false here
      if (a.length !== b.length) { return false; }
      /*
       * a shadowed or [[Prototype]]-swapped `length` decides which elements are compared, so only then is the loop needed;
       * short arrays include empty ones, and so those with a detached buffer, which `Buffer.from` throws on
       */
      if (
        bytesEqual
        && $typedArrayLength
        && a.length >= minBytesEqualLength
        && floatArrays[aWhich] !== true
        && a.length === $typedArrayLength(a)
        && b.length === $typedArrayLength(b)
      ) {
        return bytesEqual(a, b);
      }
      for (i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) { return false; }
      }
      return true;
    }
  }

  var aIsBuffer = isBuffer(a);
  var bIsBuffer = isBuffer(b);
  if (aIsBuffer !== bIsBuffer) { return false; }
  if (aIsBuffer || bIsBuffer) { // && would work too, because both are true or both false here
    if (a.length !== b.length) { return false; }
    for (i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) { return false; }
    }
    return true;
  }

  if (!hasBuiltinSlots && !bothViews && !bothSameCollection) {
    var aIsArrayBuffer = isArrayBuffer(a);
    var bIsArrayBuffer = isArrayBuffer(b);
    if (aIsArrayBuffer !== bIsArrayBuffer) { return false; }
    if (aIsArrayBuffer || bIsArrayBuffer) { // && would work too, because both are true or both false here
      if (byteLength(a) !== byteLength(b)) { return false; }
      return typeof Uint8Array === 'function' && internalDeepEqual(new Uint8Array(a), new Uint8Array(b), opts, channel);
    }

    var aIsSAB = isSharedArrayBuffer(a);
    var bIsSAB = isSharedArrayBuffer(b);
    if (aIsSAB !== bIsSAB) { return false; }
    if (aIsSAB || bIsSAB) { // && would work too, because both are true or both false here
      if (sabByteLength(a) !== sabByteLength(b)) { return false; }
      return typeof Uint8Array === 'function' && internalDeepEqual(new Uint8Array(a), new Uint8Array(b), opts, channel);
    }
  }

  if (eitherMaybeView) {
    var aIsDataView = isDataView(a);
    var bIsDataView = isDataView(b);
    if (aIsDataView !== bIsDataView) { return false; }
    // both are true or both false here
    if (aIsDataView && !internalDeepEqual(dataViewBytes(a), dataViewBytes(b), opts, channel)) { return false; }
  }

  if (typeof a !== typeof b) { return false; }

  var ka = objectKeys(a);
  var kb = objectKeys(b);
  // having the same number of owned properties (keys incorporates hasOwnProperty)
  if (ka.length !== kb.length) { return false; }

  // the same set of keys (although not necessarily the same order)
  if (!sameKeys(ka, kb)) { return false; }

  // equivalent values for every corresponding key, and ~~~possibly expensive deep test
  for (i = ka.length - 1; i >= 0; i--) {
    key = ka[i];
    if (!internalDeepEqual(a[key], b[key], opts, channel)) { return false; }
  }

  if (!collectionsKnown && !hasBuiltinSlots && !bothViews) {
    aCollection = whichCollection(a);
    bCollection = whichCollection(b);
  }
  if (aCollection !== bCollection) {
    return false;
  }
  if (aCollection === 'Set' || bCollection === 'Set') { // aCollection === bCollection
    return setEquiv(a, b, opts, channel);
  }
  if (aCollection === 'Map') { // aCollection === bCollection
    return mapEquiv(a, b, opts, channel);
  }

  return true;
}

module.exports = function deepEqual(a, b, opts) {
  return internalDeepEqual(a, b, opts, getSideChannel());
};
