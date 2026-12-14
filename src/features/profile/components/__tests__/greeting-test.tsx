import { render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import type { AuthUser } from '@/features/auth/types';
import { getGreeting, Greeting } from '@/features/profile/components/greeting';
import { setupStore } from '@/store';

const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};

describe('getGreeting', () => {
  it.each([
    [user, 'Hello, Emily'],
    [{ ...user, firstName: '  Ada  ' }, 'Hello, Ada'],
    [{ ...user, firstName: '' }, 'Hello'],
    [{ ...user, firstName: '   ' }, 'Hello'],
    // Defensive: a malformed profile at runtime must not print "undefined"/"null".
    [{ ...user, firstName: undefined as unknown as string }, 'Hello'],
    [{ ...user, firstName: null as unknown as string }, 'Hello'],
    [null, 'Hello'],
  ])('greets %p as %p', (profile, greeting) => {
    expect(getGreeting(profile)).toBe(greeting);
  });
});

describe('Greeting', () => {
  const renderWith = (profile: AuthUser | null) =>
    render(
      <Provider
        store={setupStore({ auth: profile ? { status: 'signedIn', user: profile } : { status: 'signedOut', user: null } })}>
        <Greeting />
      </Provider>
    );

  it("shows the signed-in user's first name as a heading, and nothing else from the profile", async () => {
    await renderWith(user);

    expect(screen.getByRole('header', { name: 'Hello, Emily' })).toBeOnTheScreen();
    expect(screen.getByText('Explore Beyond the Ordinary.')).toBeOnTheScreen();
    expect(screen.queryByText(/Johnson|emilys|@/)).toBeNull();
  });

  it('shows a plain greeting when the first name is missing or the profile is unavailable', async () => {
    await renderWith({ ...user, firstName: '' });
    expect(screen.getByRole('header', { name: 'Hello' })).toBeOnTheScreen();

    await renderWith(null);
    expect(screen.getByRole('header', { name: 'Hello' })).toBeOnTheScreen();
    expect(screen.queryByText(/undefined|null|,\s*$/)).toBeNull();
  });
});
