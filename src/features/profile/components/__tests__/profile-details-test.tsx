import { fireEvent, render, screen } from '@testing-library/react-native';

import type { AuthUser } from '@/features/auth/types';
import { isUsableImageUrl, ProfileAvatar } from '@/features/profile/components/profile-avatar';
import { getDisplayName, ProfileDetails } from '@/features/profile/components/profile-details';

const user: AuthUser = {
  id: 7,
  username: 'testuser',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  image: 'https://dummyjson.com/icon/testuser/128',
};

const renderDetails = (overrides: Partial<Parameters<typeof ProfileDetails>[0]> = {}) =>
  render(<ProfileDetails user={user} onLogout={jest.fn()} isLoggingOut={false} logoutError={null} {...overrides} />);

describe('ProfileDetails', () => {
  it('shows the full name, username and email of the given user', async () => {
    await renderDetails();

    expect(screen.getByRole('header', { name: 'Ada Lovelace' })).toBeOnTheScreen();
    expect(screen.getByText('@testuser')).toBeOnTheScreen();
    expect(screen.getByLabelText('Username, testuser')).toBeOnTheScreen();
    expect(screen.getByLabelText('Email, ada@example.com')).toBeOnTheScreen();
  });

  it('has an accessible Logout button that calls onLogout', async () => {
    const onLogout = jest.fn();
    await renderDetails({ onLogout });

    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('shows a busy, disabled Logout button while logging out', async () => {
    const onLogout = jest.fn();
    await renderDetails({ onLogout, isLoggingOut: true });

    const button = screen.getByRole('button', { name: 'Log out' });
    expect(button).toBeDisabled();
    expect(button).toBeBusy();
    await fireEvent.press(button);
    expect(onLogout).not.toHaveBeenCalled();
  });

  it('shows the logout error as an alert', async () => {
    await renderDetails({ logoutError: 'Please try again.' });

    expect(screen.getByRole('alert')).toHaveTextContent('Please try again.', { exact: false });
  });
});

describe('getDisplayName', () => {
  it('joins first and last name, falling back to the username', () => {
    expect(getDisplayName(user)).toBe('Ada Lovelace');
    expect(getDisplayName({ ...user, lastName: '' })).toBe('Ada');
    expect(getDisplayName({ ...user, firstName: ' ', lastName: '' })).toBe('testuser');
  });
});

describe('ProfileAvatar', () => {
  it('shows the profile image for a valid HTTPS URL', async () => {
    await render(<ProfileAvatar uri={user.image} name="Ada Lovelace" />);

    const image = screen.getByTestId('profile-avatar-image');
    expect(image).toHaveProp('accessibilityLabel', 'Profile picture of Ada Lovelace');
    expect(screen.queryByTestId('profile-avatar-fallback')).toBeNull();
  });

  it.each(['', '   ', 'not a url', 'http://insecure.example.com/a.png'])(
    'shows the fallback avatar for an unusable URL (%p)',
    async (uri) => {
      await render(<ProfileAvatar uri={uri} name="Ada Lovelace" />);

      expect(screen.getByTestId('profile-avatar-fallback')).toBeOnTheScreen();
      expect(screen.getByLabelText('Ada Lovelace, no profile picture')).toBeOnTheScreen();
      expect(screen.queryByTestId('profile-avatar-image')).toBeNull();
    }
  );

  it('switches to the fallback avatar when the image fails to load', async () => {
    await render(<ProfileAvatar uri={user.image} name="Ada Lovelace" />);

    await fireEvent(screen.getByTestId('profile-avatar-image'), 'error', { nativeEvent: { error: 'HTTP 404' } });

    expect(screen.getByTestId('profile-avatar-fallback')).toBeOnTheScreen();
    expect(screen.queryByTestId('profile-avatar-image')).toBeNull();
  });

  it('tries again when the URL changes after a failure', async () => {
    const { rerender } = await render(<ProfileAvatar uri={user.image} name="Ada Lovelace" />);
    await fireEvent(screen.getByTestId('profile-avatar-image'), 'error', { nativeEvent: { error: 'HTTP 404' } });

    await rerender(<ProfileAvatar uri="https://dummyjson.com/icon/other/128" name="Ada Lovelace" />);

    expect(screen.getByTestId('profile-avatar-image')).toBeOnTheScreen();
  });

  it('accepts only HTTPS URLs', () => {
    expect(isUsableImageUrl('https://dummyjson.com/icon/emilys/128')).toBe(true);
    expect(isUsableImageUrl('http://dummyjson.com/icon/emilys/128')).toBe(false);
    expect(isUsableImageUrl('')).toBe(false);
  });
});
