import { useEffect, useRef, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { View } from 'react-native';

// Det, turen peger på, som data-tour på web. Biblioteket pakker hvert mål ind
// i TourTarget, og turen måler det med measureInWindow. example er et
// eksempel for en bruger uden bøger, så trinnet viser sin example-tekst.
export type TourName = 'new-book' | 'continue' | 'book' | 'profile';

export type Target = { ref: RefObject<ComponentRef<typeof View> | null>; radius: number; example: boolean };

const targets = new Map<TourName, Target>();

export const tourTarget = (name: TourName) => targets.get(name);

export function TourTarget({
  name,
  radius,
  example = false,
  children,
}: {
  name: TourName;
  // Målets runding, så fremhævningen får samme form.
  radius: number;
  example?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const target = { ref, radius, example };
    targets.set(name, target);
    return () => {
      if (targets.get(name) === target) targets.delete(name);
    };
  }, [name, radius, example]);
  // collapsable={false}, så Android ikke fjerner den View, der skal måles.
  return (
    <View ref={ref} collapsable={false}>
      {children}
    </View>
  );
}
