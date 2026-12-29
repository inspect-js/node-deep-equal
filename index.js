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
var hasOnlyElements = require('./only-elements');

var sabByteLength = callBound('SharedArrayBuffer.prototype.byteLength', true);
var $typedArrayLength = callBound('%TypedArray.prototype.length%', true);

// below about this many elements, comparing them in a loop is faster than creating the `Buffer`s to compare natively
var minBytesEqualLength = 64;
// below about this many elements, listing their keys is faster than copying the view to find any other keys natively
var minOnlyElementsLength = 64;

// `-0`/`0` and `NaN`s mean that float elements can be `===` with different bytes, or the same bytes without being `===`
var floatArrays = {
  Float16Array: true,
  Float32Array: true,
  Float64Array: true
};

// only when `length` is each view's own, since a shadowed or [[Prototype]]-swapped one decides which elements are compared
function canCompareBytes(a, b) {
  return !!bytesEqual
    && !!$typedArrayLength
    && a.length === $typedArrayLength(a)
    && b.length === $typedArrayLength(b);
}

var $getTime = callBound('Date.prototype.getTime');
var gPO = Object.getPrototypeOf;
var $objToString = callBound('Object.prototype.toString');

var $Set = GetIntrinsic('%Set%', true);
var $mapHas = callBound('Map.prototype.has', true);
var $mapGet = callBound('Map.prototype.get', true);
var $mapSize = callBound('Map.prototype.size', true);
var $setAdd = callBound('Set.prototype.add', true);
var $setHas = callBound('Set.prototype.has', true);
var $setSize = callBound('Set.prototype.size', true);
// unlike `Symbol.iterator`, these work on a Map or Set whose [[Prototype]] has been changed
var $mapEntries = callBound('Map.prototype.entries', true);
var $setValues = callBound('Set.prototype.values', true);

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

function candidateMatches(map, val, item, candidate, opts, path) {
  return internalDeepEqual(val, candidate, opts, path) // eslint-disable-line no-use-before-define
    && (!map || internalDeepEqual(item, $mapGet(map, candidate), opts, path)); // eslint-disable-line no-use-before-define
}

/*
 * adapted from node's `setObjectEquiv` and `mapObjectEquiv`: unmatched candidates live in `values[start..end]`,
 * and both ends are tried before searching the rest, so that collections in the same or the reverse order match in linear time.
 */
function Pool() {
  this.values = [];
  this.start = 0;
  this.end = -1;
  this.forward = true;
}

Pool.prototype.add = function addCandidate(value) {
  this.end += 1;
  this.values[this.end] = value;
};

Pool.prototype.isEmpty = function hasNoCandidates() {
  return this.start > this.end;
};

Pool.prototype.take = function takeEqualCandidate(map, val, item, opts, path) {
  var values = this.values;
  var start = this.start;
  var end = this.end;
  if (start > end) {
    return false;
  }
  var from = start;
  if (this.forward) {
    if (candidateMatches(map, val, item, values[start], opts, path)) {
      this.start = start + 1;
      return true;
    }
    if (start === end) {
      return false;
    }
    this.forward = false;
    from = start + 1;
  }
  if (candidateMatches(map, val, item, values[end], opts, path)) {
    this.end = end - 1;
    return true;
  }
  this.forward = true;
  // scanning from the front, and filling the gap from the front, keeps nearly-sorted orders (eg, rotated, or adjacent pairs swapped) linear
  var i = from;
  while (i < end && !candidateMatches(map, val, item, values[i], opts, path)) {
    i += 1;
  }
  if (i === end) {
    return false;
  }
  values[i] = values[start];
  this.start = start + 1;
  return true;
};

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
function mapMightHaveLoosePrim(a, b, prim, item, opts, path) {
  var altValue = findLooseMatchingPrimitives(prim);
  if (altValue != null) {
    return altValue;
  }
  var curB = $mapGet(b, altValue);
  var looseOpts = assign({}, opts, { strict: false });
  if (
    (typeof curB === 'undefined' && !$mapHas(b, altValue))
    // eslint-disable-next-line no-use-before-define
    || !internalDeepEqual(item, curB, looseOpts, path)
  ) {
    return false;
  }
  // eslint-disable-next-line no-use-before-define
  return !$mapHas(a, altValue) && internalDeepEqual(item, curB, looseOpts, path);
}

// taken from https://github.com/browserify/commonjs-assert/blob/bba838e9ba9e28edf3127ce6974624208502f6bc/internal/util/comparisons.js#L441-L447
function setMightHaveLoosePrim(a, b, prim) {
  var altValue = findLooseMatchingPrimitives(prim);
  if (altValue != null) {
    return altValue;
  }

  return $setHas(b, altValue) && !$setHas(a, altValue);
}

// most comparisons are shallow, so the first few levels of the current path are kept in an array, which is much cheaper than a `side-channel`
var pathArrayLength = 16;

function Path() {
  this.objects = [];
  this.channel = null;
}

Path.prototype.has = function pathHas(obj) {
  var objects = this.objects;
  for (var i = objects.length - 1; i >= 0; i -= 1) {
    if (objects[i] === obj) {
      return true;
    }
  }
  return !!this.channel && this.channel.has(obj);
};

Path.prototype.push = function pathPush(actual, expected) {
  var objects = this.objects;
  var depth = objects.length;
  if (depth < pathArrayLength) {
    objects[depth] = actual;
    objects[depth + 1] = expected;
  } else {
    if (!this.channel) {
      this.channel = getSideChannel();
    }
    this.channel.set(actual, true);
    this.channel.set(expected, true);
  }
  return depth;
};

Path.prototype.pop = function pathPop(actual, expected, depth) {
  if (depth < pathArrayLength) {
    this.objects.length = depth;
  } else {
    this.channel['delete'](actual);
    this.channel['delete'](expected);
  }
};

function isPrimitive(x) {
  return x == null || (typeof x !== 'object' && typeof x !== 'function');
}

function internalDeepEqual(actual, expected, options, path) {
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
  // see https://github.com/nodejs/node/commit/d3aafd02efd3a403d646a3044adcf14e63a88d32 for memos inspiration

  var hasActual = path.has(actual);
  var hasExpected = path.has(expected);
  // like node, a pair that both recur along the current path is equal, and a pair where only one does is not
  if (hasActual || hasExpected) {
    return hasActual && hasExpected;
  }
  var depth = path.push(actual, expected);

  // eslint-disable-next-line no-use-before-define
  var result = objEquiv(actual, expected, opts, path, actualTag, expectedTag, untagged);

  // only track the current path, so a failed trial comparison (eg, while searching a Set) can't leave a stale match behind
  path.pop(actual, expected, depth);

  return result;
}

function isBuffer(x) {
  try {
    if (!x || typeof x !== 'object' || typeof x.length !== 'number') {
      return false;
    }
  } catch (e) {
    // a Proxy for a TypedArray, including a Buffer, throws on `length`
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

function setEquiv(a, b, opts, path) {
  if ($setSize(a) !== $setSize(b)) {
    return false;
  }
  var iA = $setValues ? $setValues(a) : getIterator(a);
  var iB = $setValues ? $setValues(b) : getIterator(b);
  var resultA;
  var resultB;
  var val;
  var pool;
  while ((resultA = iA.next()) && !resultA.done) {
    val = resultA.value;
    // an object in both Sets is deep-equal to itself, so it never needs to be searched for
    if (!$setHas(b, val)) {
      if (!val || typeof val !== 'object') {
        if (opts.strict || !setMightHaveLoosePrim(a, b, val)) {
          return false;
        }
      }
      if (!pool) { pool = new Pool(); }
      pool.add(val);
    }
  }
  if (pool) {
    while ((resultB = iB.next()) && !resultB.done) {
      val = resultB.value;
      if (!$setHas(a, val)) {
        if (opts.strict && (!val || typeof val !== 'object')) {
          return false;
        }
        if (!pool.take(null, val, null, opts, path)) {
          return false;
        }
      }
    }
    return pool.isEmpty();
  }
  return true;
}

function mapEquiv(a, b, opts, path) {
  if ($mapSize(a) !== $mapSize(b)) {
    return false;
  }
  var iA = $mapEntries ? $mapEntries(a) : getIterator(a);
  var iB = $mapEntries ? $mapEntries(b) : getIterator(b);
  var resultA;
  var resultB;
  var pool;
  var paired;
  var key;
  var item1;
  var item2;
  while ((resultA = iA.next()) && !resultA.done) {
    key = resultA.value[0];
    item1 = resultA.value[1];
    item2 = $mapGet(b, key);
    if (
      // loose equality is not transitive, so pairing a shared object key with itself could rule out the pairing node would find
      (!opts.strict && key && typeof key === 'object')
      || (typeof item2 === 'undefined' && !$mapHas(b, key))
      || !internalDeepEqual(item1, item2, opts, path)
    ) {
      if (!key || typeof key !== 'object') {
        if (opts.strict || !mapMightHaveLoosePrim(a, b, key, item1, opts, path)) {
          return false;
        }
      }
      if (!pool) { pool = new Pool(); }
      pool.add(key);
    } else if (key && typeof key === 'object') {
      if (!paired) { paired = new $Set(); }
      $setAdd(paired, key);
    }
  }

  if (pool) {
    while ((resultB = iB.next()) && !resultB.done) {
      key = resultB.value[0];
      item2 = resultB.value[1];
      if (key && typeof key === 'object') {
        if ((!paired || !$setHas(paired, key)) && !pool.take(a, key, item2, opts, path)) {
          return false;
        }
      } else if (
        !opts.strict
        && (!$mapHas(a, key) || !internalDeepEqual($mapGet(a, key), item2, opts, path))
        && !pool.take(a, key, item2, assign({}, opts, { strict: false }), path)
      ) {
        return false;
      }
    }
    return pool.isEmpty();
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

function keysEquiv(a, b, ka, kb, opts, path) {
  // having the same number of owned properties (keys incorporates hasOwnProperty)
  if (ka.length !== kb.length) { return false; }

  // the same set of keys (although not necessarily the same order)
  if (!sameKeys(ka, kb)) { return false; }

  // equivalent values for every corresponding key, and ~~~possibly expensive deep test
  for (var i = 0; i < ka.length; i++) {
    var key = ka[i];
    if (!internalDeepEqual(a[key], b[key], opts, path)) { return false; }
  }
  return true;
}

// in node < 0.12, a TypedArray's builtin properties, like `buffer` and `byteOffset`, are among its own enumerable keys
var builtinViewKeys;

function nonIndexKeys(view, which) {
  if (hasOnlyElements && view.length >= minOnlyElementsLength && hasOnlyElements(view, which)) { return []; }
  var keys = objectKeys(view);
  // every element is an own enumerable key, so when there are only that many keys, there are no others
  if ($typedArrayLength && keys.length === $typedArrayLength(view)) { return []; }
  if (!builtinViewKeys) {
    builtinViewKeys = {};
    var oneElementKeys = objectKeys(new Uint8Array(1));
    for (var k = 0; k < oneElementKeys.length; k++) {
      builtinViewKeys[oneElementKeys[k]] = String(Number(oneElementKeys[k])) !== oneElementKeys[k];
    }
  }
  var rest = [];
  for (var i = 0; i < keys.length; i++) {
    // a TypedArray can not have an own property with a numeric key, other than an element
    if (String(Number(keys[i])) !== keys[i] && builtinViewKeys[keys[i]] !== true) { rest[rest.length] = keys[i]; }
  }
  return rest;
}

function typedArrayElementsEqual(a, b, which, strict) {
  // like node, strictly equal float arrays have the same bytes, so `-0` and `0` differ, and `NaN`s are equal when their bits are
  var strictFloats = strict && floatArrays[which] === true;
  // short arrays include empty ones, and so those with a detached buffer, which `Buffer.from` throws on
  if (
    a.length >= minBytesEqualLength
    && (strictFloats || floatArrays[which] !== true)
    && canCompareBytes(a, b)
  ) {
    return bytesEqual(a, b);
  }
  var sawNaNs = false;
  for (var i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      if (!strictFloats || a[i] === a[i] || b[i] === b[i]) { return false; }
      sawNaNs = true;
    } else if (strictFloats && a[i] === 0 && 1 / a[i] !== 1 / b[i]) {
      return false;
    }
  }
  // two `NaN`s can have different bits; without a way to compare bytes, they are equal, like `Object.is`
  return !sawNaNs || !canCompareBytes(a, b) || bytesEqual(a, b);
}

function objEquiv(a, b, opts, path, aTag, bTag, untagged) {
  /* eslint max-statements: [2, 125], max-lines-per-function: [2, 160], max-depth: [2, 5], max-lines: [2, 700], complexity: [2, 90], max-params: [2, 7] */
  var i;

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
  // `length` is not an enumerable own key, so without this, arrays differing only in trailing holes would be equal
  if (aIsArray && a.length !== b.length) { return false; }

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
      if (a.length !== b.length || !typedArrayElementsEqual(a, b, aWhich, opts.strict)) { return false; }
      // like node, the rest of a TypedArray's own properties are compared too
      return keysEquiv(a, b, nonIndexKeys(a, aWhich), nonIndexKeys(b, bWhich), opts, path);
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
      return typeof Uint8Array === 'function' && internalDeepEqual(new Uint8Array(a), new Uint8Array(b), opts, path);
    }

    var aIsSAB = isSharedArrayBuffer(a);
    var bIsSAB = isSharedArrayBuffer(b);
    if (aIsSAB !== bIsSAB) { return false; }
    if (aIsSAB || bIsSAB) { // && would work too, because both are true or both false here
      if (sabByteLength(a) !== sabByteLength(b)) { return false; }
      return typeof Uint8Array === 'function' && internalDeepEqual(new Uint8Array(a), new Uint8Array(b), opts, path);
    }
  }

  if (eitherMaybeView) {
    var aIsDataView = isDataView(a);
    var bIsDataView = isDataView(b);
    if (aIsDataView !== bIsDataView) { return false; }
    // both are true or both false here
    if (aIsDataView && !internalDeepEqual(dataViewBytes(a), dataViewBytes(b), opts, path)) { return false; }
  }

  if (typeof a !== typeof b) { return false; }

  if (!keysEquiv(a, b, objectKeys(a), objectKeys(b), opts, path)) { return false; }

  if (!collectionsKnown && !hasBuiltinSlots && !bothViews) {
    aCollection = whichCollection(a);
    bCollection = whichCollection(b);
  }
  if (aCollection !== bCollection) {
    return false;
  }
  if (aCollection === 'Set' || bCollection === 'Set') { // aCollection === bCollection
    return setEquiv(a, b, opts, path);
  }
  if (aCollection === 'Map') { // aCollection === bCollection
    return mapEquiv(a, b, opts, path);
  }

  return true;
}

module.exports = function deepEqual(a, b, opts) {
  return internalDeepEqual(a, b, opts, new Path());
};
