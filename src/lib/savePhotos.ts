import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';

async function downloadOnWeb(uri: string, filename: string): Promise<void> {
  try {
    const res = await fetch(uri);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  } catch {
    if (typeof window !== 'undefined') {
      window.open(uri, '_blank', 'noopener,noreferrer');
    }
  }
}

/**
 * Saves one or more check-in photos (local camera URIs or remote Supabase URLs)
 * to the device Photos/Gallery (native) or triggers a file download (web).
 * Returns the number of photos saved.
 */
export async function savePhotosToDevice(
  rawUris: (string | null | undefined)[]
): Promise<number> {
  const uris = Array.from(
    new Set(rawUris.filter((u): u is string => typeof u === 'string' && u.trim().length > 0))
  );

  if (uris.length === 0) {
    return 0;
  }

  const stamp = Date.now();

  if (Platform.OS === 'web') {
    for (let i = 0; i < uris.length; i += 1) {
      const suffix = uris.length === 2 ? (i === 0 ? 'back' : 'front') : 'photo';
      await downloadOnWeb(uris[i], `jjan-${stamp}-${suffix}.jpg`);
    }
    return uris.length;
  }

  // Request write-only photo permission so we don't ask for full library read access
  const permission = await requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) {
    throw new Error('Allow photo library access in Settings to save photos.');
  }

  let savedCount = 0;

  for (let i = 0; i < uris.length; i += 1) {
    const uri = uris[i];
    const isRemote = uri.startsWith('http://') || uri.startsWith('https://');

    if (isRemote) {
      const tempFile = new File(Paths.cache, `jjan_save_${stamp}_${i}.jpg`);
      try {
        const downloaded = await File.downloadFileAsync(uri, tempFile, {
          idempotent: true,
        });
        await Asset.create(downloaded.uri);
        savedCount += 1;
      } finally {
        try {
          if (tempFile.exists) {
            tempFile.delete();
          }
        } catch {
          // ignore cache cleanup errors
        }
      }
    } else {
      await Asset.create(uri);
      savedCount += 1;
    }
  }

  return savedCount;
}
