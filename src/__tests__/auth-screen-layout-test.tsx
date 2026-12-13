import { StyleSheet } from 'react-native';
import { renderRouter, screen, within } from 'expo-router/testing-library';

// Layout configuration of the real auth screens (T14a). Jest has no real keyboard, viewport or
// touch scrolling, so these tests can only verify the configuration that makes the form reachable:
// every field lives inside a ScrollView whose content can grow beyond the screen, and that
// ScrollView sits inside the KeyboardAvoidingView. Real-device behaviour must be checked in Expo Go.

// Since T15 the root layout restores the saved session first; an empty in-memory SecureStore makes
// it finish as signed out, so the auth screens are shown.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);

afterEach(() => {
  jest.clearAllTimers(); // renderRouter uses fake timers
});

type HostElement = ReturnType<typeof screen.getByLabelText>;

/** Walks up from an element to its nearest RCTScrollView host. */
function scrollViewAround(element: HostElement): HostElement {
  let node: HostElement | null = element;
  while (node && node.type !== 'RCTScrollView') {
    node = node.parent;
  }
  if (!node) {
    throw new Error('Element is not inside a ScrollView');
  }
  return node;
}

function expectKeyboardAwareScrollLayout(scrollView: HostElement) {
  const containerStyle = StyleSheet.flatten(scrollView.props.contentContainerStyle);
  expect(containerStyle.flexGrow).toBe(1);
  expect(containerStyle.flex).toBeUndefined(); // the T14a bug: flex: 1 pinned the content height
  expect(scrollView).toHaveProp('keyboardShouldPersistTaps', 'handled');

  // KeyboardAvoidingView (behavior="padding") renders a flex-1 View carrying a paddingBottom that
  // equals the keyboard overlap (0 while the keyboard is closed), directly around the ScrollView.
  const keyboardAvoidingView = scrollView.parent;
  expect(keyboardAvoidingView).toHaveStyle({ flex: 1, paddingBottom: 0 });
}

describe('Register screen layout', () => {
  it('puts all six fields and the submit button inside one keyboard-aware, growable ScrollView', async () => {
    await renderRouter('./src/app', { initialUrl: '/register' });

    const scrollView = scrollViewAround(screen.getByLabelText('First name'));
    const inScroll = within(scrollView);
    ['First name', 'Last name', 'Username', 'Email', 'Password', 'Confirm password'].forEach((label) => {
      expect(inScroll.getByLabelText(label)).toBeOnTheScreen();
    });
    expect(inScroll.getByRole('button', { name: 'Create account' })).toBeOnTheScreen();
    expect(inScroll.getByRole('button', { name: 'Back to sign in' })).toBeOnTheScreen();

    expectKeyboardAwareScrollLayout(scrollView);
  });
});

describe('Login screen layout (regression check for the shared Screen change)', () => {
  it('keeps the form inside the same keyboard-aware, growable ScrollView', async () => {
    await renderRouter('./src/app', { initialUrl: '/login' });

    const scrollView = scrollViewAround(screen.getByLabelText('Username'));
    const inScroll = within(scrollView);
    expect(inScroll.getByLabelText('Password')).toBeOnTheScreen();
    expect(inScroll.getByRole('button', { name: 'Sign in' })).toBeOnTheScreen();
    expect(inScroll.getByRole('button', { name: 'Create an account' })).toBeOnTheScreen();

    expectKeyboardAwareScrollLayout(scrollView);
    // Login's short content is still vertically centred (flexGrow fills the screen).
    expect(StyleSheet.flatten(scrollView.props.contentContainerStyle)).toMatchObject({ justifyContent: 'center' });
  });
});
