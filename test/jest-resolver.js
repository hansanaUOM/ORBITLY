/*
 * Jest resolver (T42): Reanimated's documented Jest resolver, chained in front of the resolver the
 * jest-expo preset already uses (`@react-native/jest-preset`), so existing resolution is unchanged.
 *
 * Reanimated 4 / Worklets must load their web (JS) implementations under Jest; without this,
 * importing `react-native-reanimated` fails ("Cannot read properties of undefined (reading
 * 'loadUnpackersWithCode')"). Docs: https://docs.swmansion.com/react-native-reanimated/docs/guides/testing
 */
const reanimatedResolver = require('react-native-reanimated/jest/resolver');
const reactNativeResolver = require('@react-native/jest-preset/jest/resolver');

/** @type {import('jest-resolve').SyncResolver} */
module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    defaultResolver: (innerRequest, innerOptions) =>
      reactNativeResolver(innerRequest, { ...innerOptions, defaultResolver: options.defaultResolver }),
  });
