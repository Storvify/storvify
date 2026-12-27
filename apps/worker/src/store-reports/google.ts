import type { storeReports } from '@storvify/db';
import { ENV } from 'varlock/env';
import type { Amounts } from './amounts';
import { signJwt } from './jwt';

type Report = typeof storeReports.$inferSelect;

const API =
  'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.storvify.app/externalTransactions';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const TIMEOUT_MS = 30_000;

// Google regner i milliontedele af en krone, som tekst.
const micros = (ore: number) => String(ore * 10_000);

async function accessToken(): Promise<string> {
  const { GOOGLE_PLAY_CLIENT_EMAIL: email, GOOGLE_PLAY_PRIVATE_KEY: key } = ENV;
  if (!email || !key) throw new Error('GOOGLE_PLAY_CLIENT_EMAIL and GOOGLE_PLAY_PRIVATE_KEY are missing');
  const assertion = signJwt(
    'RS256',
    {},
    { iss: email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: TOKEN_URL },
    key,
  );
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Google login: ${response.status}`);
  return ((await response.json()) as { access_token: string }).access_token;
}

export async function sendToGoogle(report: Report, amounts: Amounts): Promise<void> {
  const currency = report.currency.toUpperCase();
  const price = (ore: number) => ({ priceMicros: micros(ore), currency });
  const time = report.occurredAt.toISOString();
  const refund = report.kind === 'refund';
  const url = refund ? `${API}/${report.purchaseId}:refund` : `${API}?externalTransactionId=${report.id}`;
  const body = refund
    ? {
        refundTime: time,
        // En delvis refusion skal være mindre end resten, så den sidste er fuld.
        ...(amounts.net === 0
          ? { fullRefund: {} }
          : { partialRefund: { refundId: report.id, refundPreTaxAmount: price(amounts.exclusive) } }),
      }
    : {
        originalPreTaxAmount: price(amounts.exclusive),
        originalTaxAmount: price(amounts.tax),
        transactionTime: time,
        oneTimeTransaction: { externalTransactionToken: report.token },
        userTaxAddress: { regionCode: 'DK' },
      };
  const authorization = `Bearer ${await accessToken()}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.ok) return;
  const message = `Google ${response.status}: ${(await response.text()).slice(0, 500)}`;
  // Gik svaret tabt i et tidligere forsøg, afviser Google dubletten. Står
  // salget der med det rigtige beløb, er det meldt.
  const existing = await fetch(`${API}/${report.purchaseId ?? report.id}`, {
    headers: { authorization },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (existing.ok) {
    const { currentPreTaxAmount } = (await existing.json()) as { currentPreTaxAmount?: { priceMicros?: string } };
    // Google udelader et beløb på 0.
    if ((currentPreTaxAmount?.priceMicros ?? '0') === micros(amounts.net)) return;
  }
  throw new Error(message);
}
