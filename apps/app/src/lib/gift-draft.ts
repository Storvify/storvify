import type { GiftDelivery } from '@storvify/shared';

// Udkastet til et gavekort, mens køberen går gennem de fire trin. Det ligger i
// sessionStorage, så det overlever turen til Stripe og tilbage, men ikke at
// fanen lukkes. Lageret kan være slået fra; så starter man forfra.
const KEY = 'sv_gift_draft';

export interface GiftDraft {
  recipientName: string;
  // null: brug navnet fra profilen.
  fromName: string | null;
  delivery: GiftDelivery;
  recipientEmail: string;
  deliverOn: string;
  deliverTime: string;
  copyToBuyer: boolean;
  // Den valgte bog som ekstra sider (GIFT_BOOKS).
  extraPages: number;
}

export function loadGiftDraft(): Partial<GiftDraft> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<GiftDraft>;
  } catch {
    return {};
  }
}

export function saveGiftDraft(draft: GiftDraft | null) {
  try {
    if (draft) sessionStorage.setItem(KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Uden lager huskes udkastet ikke.
  }
}
