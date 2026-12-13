import { EmptyState } from '@/components/ui/state-views';
import { Screen } from '@/components/ui/screen';

// Placeholder (T09 navigation skeleton). The profile and logout are built in T16.
export default function ProfileScreen() {
  return (
    // The tab header handles the top inset and the tab bar the bottom one.
    <Screen edges={['left', 'right']}>
      <EmptyState icon="user" title="Profile" message="Your account details will appear here." />
    </Screen>
  );
}
