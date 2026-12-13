import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { BorderWidth, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const AVATAR_SIZE = 96;

/** Only HTTPS image URLs are loaded (CLAUDE.md §5); anything else shows the fallback. */
export function isUsableImageUrl(uri: string): boolean {
  return /^https:\/\/\S+$/i.test(uri.trim());
}

export type ProfileAvatarProps = {
  /** Profile image URL; may be empty. */
  uri: string;
  /** The user's display name, for the screen-reader label. */
  name: string;
};

/**
 * Round profile picture. Falls back to a Feather `user` icon when the URL is empty/not HTTPS or the
 * image fails to load (e.g. offline and never cached).
 */
export function ProfileAvatar({ uri, name }: ProfileAvatarProps) {
  const theme = useTheme();
  // Remember which URL failed, so a different user's (or a corrected) URL is tried again.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const imageUri = uri.trim();
  const showImage = isUsableImageUrl(imageUri) && failedUri !== imageUri;

  const frame = [styles.avatar, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }];

  if (!showImage) {
    return (
      <View
        style={[frame, styles.centered]}
        testID="profile-avatar-fallback"
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${name}, no profile picture`}>
        <Icon name="user" size={AVATAR_SIZE / 2} color="textMuted" />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: imageUri }}
      style={frame}
      contentFit="cover"
      transition={150}
      testID="profile-avatar-image"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Profile picture of ${name}`}
      onError={() => setFailedUri(imageUri)}
    />
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: Radius.full,
    borderWidth: BorderWidth.default,
    overflow: 'hidden',
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
