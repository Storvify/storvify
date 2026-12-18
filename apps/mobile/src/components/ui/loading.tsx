import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Loader } from './loader';
import { Text } from './text';

// Loaderen kommer først frem efter SHOW_AFTER ms, så en side, der hentes
// hurtigt, bare skifter uden at blinke (som PageLoader på web).
const SHOW_AFTER = 400;

/** En hel skærm, der venter på data. */
export function Loading({ label }: { label?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setShow(true), SHOW_AFTER);
    return () => clearTimeout(id);
  }, []);

  return (
    <View className="flex-1 items-center justify-center gap-3">
      {show ? (
        <>
          <Loader size={56} />
          {label ? <Text variant="bodySm" muted>{label}</Text> : null}
        </>
      ) : null}
    </View>
  );
}
