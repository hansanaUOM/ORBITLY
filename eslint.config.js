// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // dist/: build output. .expo/: Expo-generated types/cache (gitignored).
    // .github/modernize/: local editor tooling (gitignored), not app code.
    ignores: ['dist/*', '.expo/*', '.github/modernize/*'],
  },
]);
