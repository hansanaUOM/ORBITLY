import { Screen } from '@/components/ui/screen';
import { selectCurrentUser } from '@/features/auth/auth-slice';
import { useLogout } from '@/features/auth/use-logout';
import { ProfileDetails } from '@/features/profile/components/profile-details';
import { useAppSelector } from '@/store/hooks';

export default function ProfileScreen() {
  const user = useAppSelector(selectCurrentUser);
  const { logout, isLoggingOut, error } = useLogout();

  // Only reachable while signed in; `user` is briefly null as the guard switches to Login on logout.
  if (!user) {
    return null;
  }

  return (
    // The tab header handles the top inset and the tab bar the bottom one.
    <Screen scrollable edges={['left', 'right']} testID="profile-screen">
      <ProfileDetails
        user={user}
        onLogout={() => void logout()}
        isLoggingOut={isLoggingOut}
        logoutError={error}
      />
    </Screen>
  );
}
