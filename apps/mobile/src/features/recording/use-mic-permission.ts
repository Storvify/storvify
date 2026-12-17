import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync, type PermissionResponse } from 'expo-audio';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

/**
 * 'blocked': brugeren har sagt nej, og telefonen spørger ikke igen, så
 * mikrofonen kan kun slås til i telefonens indstillinger (openSettings).
 */
export type MicPermission = 'unknown' | 'undetermined' | 'granted' | 'denied' | 'blocked';

function toPermission(response: PermissionResponse): MicPermission {
  if (response.granted) return 'granted';
  if (response.status === 'undetermined') return 'undetermined';
  return response.canAskAgain ? 'denied' : 'blocked';
}

/**
 * Om appen må bruge mikrofonen. Skærmen kan forklare, hvorfor der spørges,
 * før request() viser telefonens dialog med teksten fra app.config.ts.
 * Tilladelsen læses igen, når man kommer tilbage til appen, så et ja i
 * indstillingerne slår igennem med det samme.
 */
export function useMicPermission() {
  const [permission, setPermission] = useState<MicPermission>('unknown');

  useEffect(() => {
    const refresh = () =>
      getRecordingPermissionsAsync().then(
        (response) => setPermission(toPermission(response)),
        () => undefined,
      );
    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => subscription.remove();
  }, []);

  // Svarer om appen må bruge mikrofonen.
  const request = useCallback(async () => {
    const response = await requestRecordingPermissionsAsync().catch(() => null);
    if (!response) return false;
    setPermission(toPermission(response));
    return response.granted;
  }, []);

  return { permission, request, openSettings: () => Linking.openSettings() };
}
