import type { Provider } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { AppleIcon, GoogleIcon } from '../icons';

type OAuthProvider = Extract<Provider, 'google' | 'apple'>;

// Google og Apple på både login og opret konto. Hos udbyderen er der ingen
// forskel: findes kontoen ikke, oprettes den. Fra sm til lg ligger de på kortet i
// AuthShell, som selv er base-200, så dér er de mørkere.
export function ProviderButtons({
  redirectTo,
  disabled,
  onStart,
  onError,
}: {
  redirectTo: string;
  disabled: boolean;
  onStart: () => void;
  onError: () => void;
}) {
  const { t } = useI18n();
  const [pending, setPending] = useState<OAuthProvider | null>(null);

  // Går brugeren tilbage fra Google eller Apple, viser browseren siden fra sin
  // cache, stadig i "Sender dig videre". Så låses knapperne op igen.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) setPending(null);
    }
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  async function login(provider: OAuthProvider) {
    onStart();
    setPending(provider);
    // Supabase sender brugeren tilbage hertil; URL'en skal stå under Redirect URLs.
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}${redirectTo}` },
    });
    if (error) {
      setPending(null);
      onError();
    }
  }

  const busy = disabled || pending !== null;

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        className="btn border-0 bg-base-200 hover:bg-base-300 sm:max-lg:bg-base-100 sm:max-lg:hover:bg-base-300 btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg w-full gap-2"
        disabled={busy}
        onClick={() => login('google')}
      >
        {pending === 'google' ? (
          <span className="loading loading-spinner loading-sm" />
        ) : (
          <GoogleIcon className="size-[18px] shrink-0 -translate-y-px" />
        )}
        {pending === 'google' ? t('login.redirecting') : t('login.google')}
      </button>
      <button
        type="button"
        className="btn border-0 bg-base-200 hover:bg-base-300 sm:max-lg:bg-base-100 sm:max-lg:hover:bg-base-300 btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg w-full gap-2"
        disabled={busy}
        onClick={() => login('apple')}
      >
        {pending === 'apple' ? (
          <span className="loading loading-spinner loading-sm" />
        ) : (
          <AppleIcon className="size-5 shrink-0 -translate-y-px" />
        )}
        {pending === 'apple' ? t('login.redirecting') : t('login.apple')}
      </button>
    </div>
  );
}
