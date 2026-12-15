/*
 * Runs after Jest's test framework is installed (T42). Reanimated's documented test setup: registers
 * its matchers (`toHaveAnimatedStyle`, …) and drives animations from Jest's timers, so tests can
 * advance fake timers to a point in, or past the end of, an animation.
 * Docs: https://docs.swmansion.com/react-native-reanimated/docs/guides/testing
 */
import { setUpTests } from 'react-native-reanimated';

setUpTests();
