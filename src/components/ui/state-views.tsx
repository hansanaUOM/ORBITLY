import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Size of the illustrative icon shown in error and empty states. */
const STATE_ICON_SIZE = 48;

function StateContainer({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <View style={styles.container} testID={testID}>
      {children}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------

export type LoadingStateProps = {
  /** Optional visible text, e.g. "Loading space news…". Also used as the screen-reader label. */
  message?: string;
  testID?: string;
};

/** Full-area loading indicator, announced to screen readers as a busy progress indicator. */
export function LoadingState({ message, testID }: LoadingStateProps) {
  const theme = useTheme();

  return (
    <View
      style={styles.container}
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message ?? 'Loading'}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite">
      <ActivityIndicator
        size="large"
        color={theme.primary}
        testID={testID ? `${testID}-spinner` : undefined}
      />
      {message ? (
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          {message}
        </ThemedText>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------

export type ErrorStateProps = {
  /** User-friendly explanation of what went wrong (never a raw error object). */
  message: string;
  /** Called when the user presses Retry. The parent decides what retrying means (e.g. refetch). */
  onRetry: () => void;
  /** Heading above the message. Defaults to "Something went wrong". */
  title?: string;
  /** Retry button text. Defaults to "Retry". */
  retryLabel?: string;
  testID?: string;
};

/** Error message with a Retry action. Contains no retry logic of its own. */
export function ErrorState({
  message,
  onRetry,
  title = 'Something went wrong',
  retryLabel = 'Retry',
  testID,
}: ErrorStateProps) {
  return (
    <StateContainer testID={testID}>
      <Icon name="alert-triangle" size={STATE_ICON_SIZE} color="danger" />
      {/* Grouped and announced as an alert so screen readers read the error when it appears. */}
      <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.textGroup}>
        <ThemedText type="heading" style={styles.centered}>
          {title}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          {message}
        </ThemedText>
      </View>
      <Button label={retryLabel} onPress={onRetry} />
    </StateContainer>
  );
}

// ---------------------------------------------------------------------------------------------

export type EmptyStateAction = {
  label: string;
  onPress: () => void;
};

export type EmptyStateProps = {
  /** Illustrative Feather icon, e.g. `heart` for no favourites. */
  icon: IconName;
  title: string;
  /** Optional supporting text below the title. */
  message?: string;
  /** Optional call to action (e.g. "Explore discoveries"). No button is shown without it. */
  action?: EmptyStateAction;
  testID?: string;
};

/** Shown when a list or screen has nothing to display. */
export function EmptyState({ icon, title, message, action, testID }: EmptyStateProps) {
  return (
    <StateContainer testID={testID}>
      <Icon name={icon} size={STATE_ICON_SIZE} color="textMuted" />
      <View style={styles.textGroup}>
        <ThemedText type="heading" style={styles.centered}>
          {title}
        </ThemedText>
        {message ? (
          <ThemedText themeColor="textSecondary" style={styles.centered}>
            {message}
          </ThemedText>
        ) : null}
      </View>
      {action ? <Button label={action.label} onPress={action.onPress} variant="secondary" /> : null}
    </StateContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  textGroup: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
});
