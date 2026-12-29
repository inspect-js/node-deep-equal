'use strict';

var GetIntrinsic = require('get-intrinsic');
var util = require('util');

var isDeepStrictEqual = util.isDeepStrictEqual;
var gPO = Object.getPrototypeOf;
var sPO = Object.setPrototypeOf;

/*
 * node >= 9 finds a TypedArray's other own enumerable properties natively, without listing every element's key.
 * A copy with the same elements and [[Prototype]] has no other properties, so the two are equal only when the view has none either.
 */
module.exports = typeof isDeepStrictEqual === 'function'
  ? function hasOnlyElements(view, which) {
    var copy = new (GetIntrinsic('%' + which + '%'))(view);
    var proto = gPO(view);
    if (gPO(copy) !== proto) {
      sPO(copy, proto);
    }
    return isDeepStrictEqual(view, copy);
  }
  : null;
