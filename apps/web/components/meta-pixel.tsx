'use client';

import {
  CONSENT_TEXT_VERSION,
  isPostId,
  landingCookie,
  MARKETING_CONSENT_COOKIE,
  MARKETING_CONSENT_DAYS,
  parseConsent,
  POST_UTM_PARAM,
  SOURCE_POST_COOKIE,
  SOURCE_POST_DAYS,
  SOURCE_POST_PARAM,
  type ConsentLog,
  type MetaEvent,
  type MetaEventName,
} from '@storvify/shared';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { CloseIcon } from '@/components/icons';
import { appPaths } from '@/lib/app-paths';
import { giftSlug, pageSlug, type content } from '@/lib/content';

// Meta Pixel og Conversions API. Intet hentes og intet gemmes, før den
// besøgende har sagt ja til markedsføringscookies. Valget (sv_marketing) er
// den eneste cookie før et ja. Banneret er kort og nævner ikke Meta; hvad
// markedsføring dækker, står i indstillingerne ved kontakten (Tilpas, og
// Cookies i footeren). Hver hændelse sendes både fra browseren og fra
// api'en (Conversions API) med samme id, så Meta tæller den én gang.

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string };
    _fbq?: Window['fbq'];
  }
}

/** Knappen i footeren åbner valget igen med denne hændelse. */
const COOKIE_SETTINGS_EVENT = 'sv:cookie-settings';
// Sendes, når valget er skrevet, så komponenten læser cookien igen.
const CONSENT_CHANGED_EVENT = 'sv:marketing-consent';

// Sider, der viser produktet og prisen.
const PRODUCT_PAGE = new RegExp(
  `/(${[...Object.values(pageSlug.price), ...Object.values(giftSlug)].join('|')})(/|$)`,
);

function readCookie(name: string): string | undefined {
  return document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

// Ikke crypto.randomUUID: den findes kun på https og localhost.
function randomId(): string {
  return crypto.getRandomValues(new Uint32Array(4)).join('-');
}

async function writeConsent(granted: boolean, apiUrl: string) {
  const previous = parseConsent(readCookie(MARKETING_CONSENT_COOKIE));
  // Kun et skift logges: et nyt ja, eller et ja, der trækkes tilbage.
  const changed = granted !== (previous?.granted ?? false);
  const id = previous?.id ?? (granted && changed ? randomId() : undefined);
  const value = `${granted ? '1' : '0'}${id ? `.${id}` : ''}`;
  document.cookie = landingCookie(MARKETING_CONSENT_COOKIE, value, MARKETING_CONSENT_DAYS, location);
  if (!granted) {
    // Metas egne cookies og opslaget, man kom fra, fjernes, når et ja trækkes tilbage.
    for (const name of ['_fbp', '_fbc', SOURCE_POST_COOKIE]) document.cookie = landingCookie(name, '', 0, location);
  }
  // Skjuler banneret (lib/cookie-prompt.ts).
  delete document.documentElement.dataset.cookiePrompt;
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
  // Safari giver højst 7 dage til en cookie, der er sat fra JavaScript. Serveren
  // sætter den igen, så valget huskes i det halve år (app/api/consent).
  const remember = fetch('/api/consent', { method: 'POST', body: value, keepalive: true }).catch(() => undefined);
  const log =
    changed && id
      ? fetch(`${apiUrl}/meta/consents`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            consentId: id,
            choice: granted ? 'granted' : 'withdrawn',
            textVersion: CONSENT_TEXT_VERSION,
          } satisfies ConsentLog),
          keepalive: true,
        }).catch(() => undefined)
      : undefined;
  await Promise.all([remember, log]);
}

function subscribe(onChange: () => void) {
  window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
  return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
}

// '1', '0' eller 'unset'. På serveren null.
function consentSnapshot(): string {
  const consent = parseConsent(readCookie(MARKETING_CONSENT_COOKIE));
  return consent ? (consent.granted ? '1' : '0') : 'unset';
}

// Kommer den besøgende fra et af vores opslag (utm_content er opslagets id,
// postLink i @storvify/shared), huskes opslaget i 30 dage, så et køb senere
// kan tælles på opslaget. Kun efter et ja.
function rememberSourcePost() {
  const id = new URLSearchParams(location.search).get(POST_UTM_PARAM);
  if (!id || !isPostId(id)) return;
  document.cookie = landingCookie(SOURCE_POST_COOKIE, id, SOURCE_POST_DAYS, location);
}

function loadPixel(pixelId: string) {
  if (window.fbq) return;
  // Metas egen indlæser: en kø, indtil scriptet er hentet.
  const fbq: NonNullable<Window['fbq']> = (...args: unknown[]) => {
    fbq.queue!.push(args);
  };
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = '2.0';
  window.fbq = fbq;
  window._fbq = fbq;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
  fbq('init', pixelId);
}

function track(apiUrl: string, eventName: MetaEventName) {
  const eventId = randomId();
  window.fbq?.('track', eventName, {}, { eventID: eventId });
  const event: MetaEvent = {
    eventName,
    eventId,
    url: location.href.split('#')[0]!.split('?')[0]!,
    fbp: readCookie('_fbp'),
    fbc: readCookie('_fbc'),
  };
  void fetch(`${apiUrl}/meta/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
    keepalive: true,
  }).catch(() => undefined);
}

type CookieText = (typeof content)['da']['cookies'];

// Fælles for knapperne i banneret og dialogen. Knapper har aldrig en kant
// (docs/STYLEGUIDE.md); Afvis og Accepter er lige store, så et nej er lige så let.
const button = 'btn h-11 rounded-full border-0 px-6 text-sm font-semibold shadow-none';
const softButton = `${button} bg-base-200 text-base-content hover:bg-base-300`;
const primaryButton = `${button} btn-primary`;

export function MetaPixel({
  pixelId,
  apiUrl,
  appUrl,
  privacyHref,
  text,
}: {
  pixelId: string;
  apiUrl: string;
  appUrl: string;
  privacyHref: string;
  text: CookieText;
}) {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribe, consentSnapshot, () => null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Cookies i footeren åbner indstillingerne.
  useEffect(() => {
    const open = () => setSettingsOpen(true);
    window.addEventListener(COOKIE_SETTINGS_EVENT, open);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, open);
  }, []);

  const granted = consent === '1';

  // Sidevisning og produktside ved hvert sideskift.
  useEffect(() => {
    if (!granted) return;
    loadPixel(pixelId);
    rememberSourcePost();
    track(apiUrl, 'PageView');
    if (PRODUCT_PAGE.test(pathname)) track(apiUrl, 'ViewContent');
  }, [granted, pathname, pixelId, apiUrl]);

  // Et klik videre til appen: gavekøb er InitiateCheckout, en ny konto er Lead.
  // Opslaget, den besøgende kom fra, følger med som ?post=, så appen kan gemme
  // det på den nye konto.
  useEffect(() => {
    if (!granted) return;
    const app = new URL(appUrl).origin;
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.('a');
      if (!link?.href.startsWith(app)) return;
      const post = readCookie(SOURCE_POST_COOKIE);
      if (post && isPostId(post)) {
        const url = new URL(link.href);
        url.searchParams.set(SOURCE_POST_PARAM, post);
        link.href = url.toString();
      }
      const path = new URL(link.href).pathname;
      if (path.startsWith(appPaths.gifts)) track(apiUrl, 'InitiateCheckout');
      else if (path.startsWith(appPaths.signup)) track(apiUrl, 'Lead');
    }
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, [granted, appUrl, apiUrl]);

  async function choose(value: boolean) {
    const saved = writeConsent(value, apiUrl);
    setSettingsOpen(false);
    // Et ja, der trækkes tilbage: siden genindlæses, så pixlen ikke kører videre.
    if (!value && granted) {
      await saved;
      location.reload();
    }
  }

  return (
    <>
      {/* Altid med i HTML'en; CSS viser det kun uden et valg (lib/cookie-prompt.ts). */}
      {!settingsOpen && (
        <CookieBanner
          text={text}
          privacyHref={privacyHref}
          onChoose={choose}
          onCustomize={() => setSettingsOpen(true)}
        />
      )}
      <CookieSettings
        open={settingsOpen}
        granted={granted}
        text={text.settings}
        onSave={choose}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}

// Første besøg: en kort besked nederst, der ikke spærrer siden.
function CookieBanner({
  text,
  privacyHref,
  onChoose,
  onCustomize,
}: {
  text: CookieText;
  privacyHref: string;
  onChoose: (granted: boolean) => void;
  onCustomize: () => void;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="sv-cookie-banner fixed inset-x-3 bottom-3 z-50 mx-auto max-w-5xl rounded-2xl bg-base-100 p-5 text-base-content shadow-[0_12px_40px_-12px_color-mix(in_oklab,var(--color-primary)_40%,transparent)] ring-1 ring-base-300 transition-[translate,opacity] delay-[600ms] duration-400 ease-out starting:translate-y-3 starting:opacity-0 motion-reduce:transition-none sm:inset-x-6 sm:bottom-6 sm:p-6"
    >
      {/* Tekst til venstre og knapper til højre fra md; under md stablet. */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-10">
        <div className="md:flex-1">
          <h2 id={titleId} className="text-base font-semibold">
            {text.title}
          </h2>
          <p className="sv-muted mt-1 text-sm leading-relaxed">
            {text.body}{' '}
            <a href={privacyHref} className="link font-medium text-base-content underline-offset-2">
              {text.privacy}
            </a>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 md:flex md:shrink-0">
          <button
            type="button"
            onClick={onCustomize}
            className={`${button} btn-ghost order-last col-span-2 md:order-none`}
          >
            {text.customize}
          </button>
          <button type="button" onClick={() => onChoose(false)} className={softButton}>
            {text.decline}
          </button>
          <button type="button" onClick={() => onChoose(true)} className={primaryButton}>
            {text.accept}
          </button>
        </div>
      </div>
    </section>
  );
}

// Indstillingerne: hver slags cookie med sin forklaring og en kontakt.
// Bundark på mobil, dialog midt på skærmen fra sm. Markedsføring står slået
// fra, til den besøgende selv slår den til.
function CookieSettings({
  open,
  granted,
  text,
  onSave,
  onClose,
}: {
  open: boolean;
  granted: boolean;
  text: CookieText['settings'];
  onSave: (granted: boolean) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [marketing, setMarketing] = useState(granted);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setMarketing(granted);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, granted]);

  return (
    <dialog ref={ref} aria-labelledby={titleId} className="modal modal-bottom sm:modal-middle" onClose={onClose}>
      <div className="modal-box max-w-lg rounded-t-2xl bg-base-100 p-6 text-base-content sm:rounded-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-semibold">
            {text.title}
          </h2>
          <form method="dialog">
            <button type="submit" aria-label={text.close} className="btn btn-circle btn-ghost -mt-1 -mr-2 size-11">
              <CloseIcon className="size-5" />
            </button>
          </form>
        </div>
        <p className="sv-muted mt-1 text-sm leading-relaxed">{text.body}</p>

        <div className="mt-5 space-y-3">
          <SettingRow title={text.necessaryTitle} body={text.necessaryBody} alwaysOn={text.alwaysOn} />
          <SettingRow
            title={text.marketingTitle}
            body={text.marketingBody}
            checked={marketing}
            onChange={setMarketing}
          />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onSave(marketing)} className={softButton}>
            {text.save}
          </button>
          <button type="button" onClick={() => onSave(true)} className={primaryButton}>
            {text.acceptAll}
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop bg-primary/40">
        <button type="submit" tabIndex={-1}>
          {text.close}
        </button>
      </form>
    </dialog>
  );
}

// En række pr. slags cookie. Med alwaysOn står teksten i stedet for en
// kontakt (en slået-fra-kontakt, man ikke kan trykke på, ligner et nej).
// Ellers er hele rækken en label, så et tryk på teksten slår kontakten om.
function SettingRow({
  title,
  body,
  alwaysOn,
  checked = false,
  onChange,
}: {
  title: string;
  body: string;
  alwaysOn?: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const bodyId = useId();
  const Row = alwaysOn ? 'div' : 'label';
  return (
    <Row className={`flex items-start justify-between gap-4 rounded-xl bg-base-200 p-4 ${alwaysOn ? '' : 'cursor-pointer'}`}>
      <span>
        <span className="block font-semibold">{title}</span>
        <span id={bodyId} className="sv-muted mt-0.5 block text-sm leading-relaxed">
          {body}
        </span>
      </span>
      {alwaysOn ? (
        <span className="shrink-0 rounded-full bg-base-300 px-2.5 py-1 text-xs font-semibold">{alwaysOn}</span>
      ) : (
        <input
          type="checkbox"
          role="switch"
          className="toggle toggle-primary mt-0.5 shrink-0"
          checked={checked}
          aria-describedby={bodyId}
          onChange={(event) => onChange?.(event.target.checked)}
        />
      )}
    </Row>
  );
}

/** Footerens link til at ændre valget. */
export function CookieSettingsButton({ label, className }: { label: string; className: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT))}>
      {label}
    </button>
  );
}
