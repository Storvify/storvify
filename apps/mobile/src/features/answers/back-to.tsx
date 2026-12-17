import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Loading } from '../../components/ui/loading';

/**
 * Går tilbage til en skærm, når den her ikke har noget at vise. Ligger den i
 * stakken, lukkes der ned til den; ellers tager den pladsen. En almindelig
 * Redirect ville lægge en kopi oven på, så tilbage gik til samme skærm.
 */
export function BackTo({ href }: { href: string }) {
  useFocusEffect(
    useCallback(() => {
      router.dismissTo(href as Href);
    }, [href]),
  );
  return <Loading />;
}
