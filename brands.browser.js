'use strict';

var isArguments = require('is-arguments');
var isArrayBuffer = require('is-array-buffer');
var isDataView = require('is-data-view');
var isDate = require('is-date-object');
var isSharedArrayBuffer = require('is-shared-array-buffer');
var whichBoxedPrimitive = require('which-boxed-primitive');
var whichCollection = require('which-collection');
var whichTypedArray = require('which-typed-array');

module.exports = {
  isArguments: isArguments,
  isArrayBuffer: isArrayBuffer,
  isDataView: isDataView,
  isDate: isDate,
  isSharedArrayBuffer: isSharedArrayBuffer,
  whichBoxedPrimitive: whichBoxedPrimitive,
  whichCollection: whichCollection,
  whichTypedArray: whichTypedArray
};
