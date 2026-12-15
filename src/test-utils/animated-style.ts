import { getAnimatedStyle } from 'react-native-reanimated';

/*
 * T42: reads the current Reanimated scale of a rendered element in Jest.
 *
 * TypeScript resolves Reanimated's web declaration (`getAnimatedStyle(): void`), but under Jest the
 * function is the one declared in `jestUtils/index.native.d.ts`:
 * `(component: { props: Record<string, unknown> }) => DefaultStyle`. This cast restores that
 * signature in one place. Requires the Reanimated Jest setup (test/jest-resolver.js and
 * test/jest-setup-after-env.ts).
 */
type AnimatedTransformStyle = { transform?: Record<string, unknown>[] };
const readAnimatedStyle = getAnimatedStyle as unknown as (component: {
  props: Record<string, unknown>;
}) => AnimatedTransformStyle;

/** The element's animated `scale` transform, or 1 when it has none. */
export function animatedScale(element: { props: Record<string, unknown> }): number {
  const scale = readAnimatedStyle(element).transform?.find((entry) => 'scale' in entry)?.scale;
  return typeof scale === 'number' ? scale : 1;
}
