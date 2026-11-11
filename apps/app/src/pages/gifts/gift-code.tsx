import { GiftCodeSchema } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { GiftCard } from '../../components/gifts/gift-card';
import { ArrowLeftIcon } from '../../components/icons';
import { fieldClass, labelClass } from '../../components/support/support-page';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/use-session';
import { Page } from './gift-redeem';

// Skriv koden fra gavekortet (designet "Gavekort - indløsning", Indløs 2).
// Koden læses uanset store og små bogstaver, mellemrum og bindestreger, og
// siden fra QR-koden tager over derfra. Kræver ikke login: storvify.com/indlos
// lander her, også for modtagere uden konto.
export function GiftCode() {
  const { t } = useI18n();
  const session = useSession();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = GiftCodeSchema.safeParse(code);
    if (!parsed.success) {
      setInvalid(true);
      document.getElementById('gift-code')?.focus();
      return;
    }
    navigate(`/gift/${parsed.data}`);
  };

  if (session === undefined) return null;
  return (
    <Page signedIn={!!session}>
      {session && (
        <Link to="/gifts" className="btn btn-ghost h-11 gap-2 self-start px-3 text-base font-bold">
          <ArrowLeftIcon className="size-5" />
          {t('nav.gifts')}
        </Link>
      )}
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight md:text-5xl">{t('giftCode.title')}</h1>
        <p className="sv-muted text-19">{t('giftCode.lead')}</p>
      </div>
      <div aria-hidden="true">
        <GiftCard recipientName="…" message={null} fromName="…" code={null} state="active" size="lg" />
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label htmlFor="gift-code" className={labelClass}>
            {t('giftCode.label')}
          </label>
          <input
            id="gift-code"
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setInvalid(false);
            }}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={24}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? 'gift-code-hint gift-code-error' : 'gift-code-hint'}
            className={`${fieldClass} h-[52px] font-mono tracking-[0.14em] uppercase`}
          />
          <span id="gift-code-hint" className="sv-muted text-15">
            {t('giftCode.hint')}
          </span>
          {invalid && (
            <span id="gift-code-error" className="text-15 font-medium text-error">
              {t('giftCode.invalid')}
            </span>
          )}
        </div>
        <button type="submit" className="btn btn-primary h-14 rounded-full text-17 font-bold">
          {t('giftCode.submit')}
        </button>
      </form>
    </Page>
  );
}
