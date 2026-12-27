import { checkVoiceLevels, type VoiceSampleIssue } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { LEVEL_MS, type Recording } from '../recording';

// Så mange målinger skal der til (ca. 10 sekunder), før de siger noget om lyden.
const MIN_LEVELS = 10_000 / LEVEL_MS;

/**
 * Tjekker den oplæste stemmeprøve for lydniveau og støj, før den kan gemmes
 * (webbens lib/voice-levels.ts, samme regel: checkVoiceLevels). Telefonen kan
 * ikke afkode filen bagefter, så optagerens måler bruges undervejs. Er der for
 * få målinger, tjekkes der ikke, så brugeren ikke spærres ude.
 *
 * undefined: optagelsen er ikke tjekket endnu. null: den er god nok.
 */
export function useVoiceCheck(
  level: number | null,
  recording: Recording | null,
): VoiceSampleIssue | null | undefined {
  const levels = useRef<number[]>([]);
  const [checked, setChecked] = useState<{ id: string; issue: VoiceSampleIssue | null } | null>(null);

  useEffect(() => {
    if (level !== null) levels.current.push(level);
  }, [level]);

  useEffect(() => {
    if (!recording) return;
    const found = levels.current.length < MIN_LEVELS ? null : checkVoiceLevels(levels.current);
    levels.current = [];
    // Androids måler giver det højeste udsving siden sidst, så de korte pauser
    // mellem ordene ses ikke, og støjen kan ikke måles. Kun niveauet tjekkes.
    setChecked({ id: recording.id, issue: Platform.OS === 'android' && found === 'noisy' ? null : found });
  }, [recording]);

  return recording && checked?.id === recording.id ? checked.issue : undefined;
}
