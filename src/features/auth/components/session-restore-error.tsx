import { ErrorState } from '@/components/ui/state-views';
import { Screen } from '@/components/ui/screen';

export type SessionRestoreErrorProps = {
  onRetry: () => void;
};

/**
 * Shown when the saved session could not be read from secure storage at launch (`restoreFailed`).
 * Deliberately not "signed out": the session may still exist, so nothing is deleted and the user can
 * retry. No storage or error details are shown.
 */
export function SessionRestoreError({ onRetry }: SessionRestoreErrorProps) {
  return (
    <Screen>
      <ErrorState
        testID="session-restore-error"
        title="Couldn't open your session"
        message="Orbitly couldn't read your saved sign-in from this device's secure storage. Nothing has been deleted — please try again."
        retryLabel="Try again"
        onRetry={onRetry}
      />
    </Screen>
  );
}
