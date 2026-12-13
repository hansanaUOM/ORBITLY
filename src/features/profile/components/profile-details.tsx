import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { FormErrorBanner } from '@/features/auth/components/form-error-banner';
import type { AuthUser } from '@/features/auth/types';
import { ProfileAvatar } from '@/features/profile/components/profile-avatar';

/** "First Last", or the username when DummyJSON returned no name. */
export function getDisplayName(user: AuthUser): string {
  return `${user.firstName} ${user.lastName}`.trim() || user.username;
}

function DetailRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    // Read as one item: "Email, emily@…".
    <View style={styles.row} accessible accessibilityLabel={`${label}, ${value}`}>
      <Icon name={icon} size={20} color="textMuted" />
      <View style={styles.rowText}>
        <ThemedText type="caption" themeColor="textSecondary">
          {label}
        </ThemedText>
        <ThemedText selectable>{value}</ThemedText>
      </View>
    </View>
  );
}

export type ProfileDetailsProps = {
  user: AuthUser;
  onLogout: () => void;
  isLoggingOut: boolean;
  /** Friendly logout error (never storage details), or null. */
  logoutError: string | null;
};

/** Presentational Profile: avatar, name, account details and the Logout action. No logout logic. */
export function ProfileDetails({ user, onLogout, isLoggingOut, logoutError }: ProfileDetailsProps) {
  const name = getDisplayName(user);

  return (
    <View style={styles.container}>
      <View style={styles.identity}>
        <ProfileAvatar uri={user.image} name={name} />
        <ThemedText type="title" accessibilityRole="header" style={styles.centered}>
          {name}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          @{user.username}
        </ThemedText>
      </View>

      <Card style={styles.details}>
        <DetailRow icon="user" label="Username" value={user.username} />
        <DetailRow icon="mail" label="Email" value={user.email} />
      </Card>

      {logoutError ? <FormErrorBanner message={logoutError} testID="logout-error" /> : null}

      <Button
        label="Log out"
        variant="secondary"
        onPress={onLogout}
        loading={isLoggingOut}
        accessibilityHint="Signs you out and removes your saved sign-in from this device"
        testID="logout-button"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
    paddingVertical: Spacing.four,
  },
  identity: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
  details: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
});
