'use strict';

// in node, Bun, and Deno, `util.types` brand checks are native and never throw; elsewhere, see `./brands.browser.js`

var callBound = require('call-bound');
var GetIntrinsic = require('get-intrinsic');

var pkgs = require('./brands.browser');

var $call = callBound('Function.prototype.call');

var types;
try {
  types = require('util').types; // eslint-disable-line global-require
} catch (e) { /**/ }

function has(name) {
  return !!types && typeof types[name] === 'function';
}

var brands = {};

// `is-arguments` is only ever true when `isArgumentsObject` is, so only real arguments objects pay for it
brands.isArguments = has('isArgumentsObject')
  ? function isArguments(value) {
    return types.isArgumentsObject(value) && pkgs.isArguments(value);
  }
  : pkgs.isArguments;

brands.isArrayBuffer = has('isArrayBuffer')
  ? function isArrayBuffer(value) {
    return types.isArrayBuffer(value);
  }
  : pkgs.isArrayBuffer;

brands.isDataView = has('isDataView')
  ? function isDataView(value) {
    return types.isDataView(value);
  }
  : pkgs.isDataView;

brands.isDate = has('isDate')
  ? function isDate(value) {
    return types.isDate(value);
  }
  : pkgs.isDate;

brands.isSharedArrayBuffer = has('isSharedArrayBuffer')
  ? function isSharedArrayBuffer(value) {
    return types.isSharedArrayBuffer(value);
  }
  : pkgs.isSharedArrayBuffer;

// non-boxed objects and functions produce `undefined`, and non-objects `null`, matching `which-boxed-primitive`
brands.whichBoxedPrimitive = has('isBoxedPrimitive')
  ? function whichBoxedPrimitive(value) {
    if (value == null || (typeof value !== 'object' && typeof value !== 'function')) {
      return null;
    }
    return types.isBoxedPrimitive(value) ? pkgs.whichBoxedPrimitive(value) : void undefined;
  }
  : pkgs.whichBoxedPrimitive;

brands.whichCollection = has('isMap') && has('isSet') && has('isWeakMap') && has('isWeakSet')
  ? function whichCollection(value) {
    if (value && typeof value === 'object') {
      if (types.isMap(value)) {
        return 'Map';
      }
      if (types.isSet(value)) {
        return 'Set';
      }
      if (types.isWeakMap(value)) {
        return 'WeakMap';
      }
      if (types.isWeakSet(value)) {
        return 'WeakSet';
      }
    }
    return false;
  }
  : pkgs.whichCollection;

// for any TypedArray, including a cross-realm one, this getter returns its type's name; `which-typed-array` tries it once per type
var $TypedArrayPrototype = GetIntrinsic('%TypedArray.prototype%', true);
var typedArrayName = has('isTypedArray')
  && $TypedArrayPrototype
  && Object.getOwnPropertyDescriptor($TypedArrayPrototype, Symbol.toStringTag);

brands.whichTypedArray = typedArrayName && typedArrayName.get
  ? function whichTypedArray(value) {
    return types.isTypedArray(value) ? $call(typedArrayName.get, value) : false;
  }
  : pkgs.whichTypedArray;

module.exports = brands;
