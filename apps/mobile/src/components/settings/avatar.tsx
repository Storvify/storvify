import { AVATAR_SIZE, initials } from '@storvify/shared';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Icon } from '../icons';
import { Text } from '../ui/text';

// Brugerens rundede billede: profilbilledet, ellers initialerne, ellers et
// ikon. Kan billedet ikke hentes (fx en udløbet signeret URL), vises
// initialerne. Som Avatar i apps/app.
export function Avatar({ name, url, size }: { name: string | null; url: string | null; size: number }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center overflow-hidden rounded-full bg-secondary">
      {url && failed !== url ? (
        <Image source={{ uri: url }} onError={() => setFailed(url)} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      ) : name ? (
        <Text variant="h3" className="font-sans-bold text-secondary-content">
          {initials(name)}
        </Text>
      ) : (
        <Icon name="user" size={size / 2} color={colors.secondaryContent} />
      )}
    </View>
  );
}

/**
 * Lader brugeren vælge et billede, skærer det til en firkant fra midten og
 * skalerer det til AVATAR_SIZE som JPEG, ligesom squareJpeg på web. Giver null,
 * hvis brugeren fortryder. Svaret er en body til useUpdateAvatar: expo/fetch
 * læser den med arrayBuffer().
 */
export async function pickSquareJpeg(): Promise<Blob | null> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;
  const side = Math.min(asset.width, asset.height);
  const image = await ImageManipulator.manipulate(asset.uri)
    .crop({ originX: (asset.width - side) / 2, originY: (asset.height - side) / 2, width: side, height: side })
    .resize({ width: AVATAR_SIZE, height: AVATAR_SIZE })
    .renderAsync();
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!base64) throw new Error('No JPEG');
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return { type: 'image/jpeg', size: bytes.byteLength, arrayBuffer: async () => bytes.buffer } as Blob;
}
