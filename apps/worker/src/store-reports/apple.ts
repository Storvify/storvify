import type { storeReports } from '@storvify/db';
import { ENV } from 'varlock/env';
import type { Amounts } from './amounts';
import { signJwt } from './jwt';

type Report = typeof storeReports.$inferSelect;

const TIMEOUT_MS = 30_000;

// Apple regner i tusindedele af en krone.
const milli = (ore: number) => ore * 10;

/** Kvitteringen er base64url-kodet JSON. Id'et i den er det, Apple vil have. */
function externalPurchaseId(token: string): string {
  const decoded = JSON.parse(Buffer.from(token, 'base64url').toString()) as { externalPurchaseId?: string };
  if (!decoded.externalPurchaseId) throw new Error('Apple token without externalPurchaseId');
  return decoded.externalPurchaseId;
}

function lineItem(report: Report, amounts: Amounts) {
  const currency = report.currency.toUpperCase();
  return {
    lineItemId: report.id,
    creationDate: report.occurredAt.getTime(),
    ...(report.kind === 'refund'
      ? { eventType: 'REFUND', referenceLineItemId: report.purchaseId }
      : { eventType: 'BUY', productType: 'ONE_TIME_BUY', productIdentifier: 'storvify.book', quantity: 1 }),
    pricingCurrency: currency,
    reportingCurrency: currency,
    amountTaxInclusive: milli(amounts.inclusive),
    amountTaxExclusive: milli(amounts.exclusive),
    taxAmount: milli(amounts.tax),
    netAmountTaxExclusive: milli(amounts.net),
    taxCountry: 'DNK',
  };
}

export async function sendToApple(report: Report, amounts: Amounts): Promise<void> {
  const { APPLE_IAP_ISSUER_ID: iss, APPLE_IAP_KEY_ID: kid, APPLE_IAP_PRIVATE_KEY: key } = ENV;
  if (!iss || !kid || !key) {
    throw new Error('APPLE_IAP_ISSUER_ID, APPLE_IAP_KEY_ID and APPLE_IAP_PRIVATE_KEY are missing');
  }
  const purchase = externalPurchaseId(report.token!);
  // Kvitteringer fra TestFlight og sandkassen må kun sendes til sandkassen.
  const host = purchase.startsWith('SANDBOX') ? 'api.storekit-sandbox.apple.com' : 'api.storekit.apple.com';
  const url = `https://${host}/externalPurchase/v1/reports`;
  const jwt = signJwt('ES256', { kid }, { iss, aud: 'appstoreconnect-v1', bid: 'com.storvify.app' }, key);
  const authorization = `Bearer ${jwt}`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify({
      requestIdentifier: report.id,
      externalPurchaseId: purchase,
      ...(report.kind === 'unused'
        ? { status: 'NO_LINE_ITEM' }
        : { status: 'LINE_ITEM', lineItems: [lineItem(report, amounts)] }),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.ok) return;
  const message = `Apple ${response.status}: ${(await response.text()).slice(0, 500)}`;
  // Gik svaret tabt i et tidligere forsøg, afviser Apple dubletten. Kan
  // meldingen hentes, er den modtaget.
  const existing = await fetch(`${url}/${report.id}`, {
    headers: { authorization },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!existing.ok) throw new Error(message);
}
