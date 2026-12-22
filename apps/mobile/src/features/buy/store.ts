import type { Store } from '@storvify/shared';

/** token er butikkens kvittering, som api'en gemmer til meldingen af salget. */
export type StoreAnswer = { go: false } | { go: true; store: Store | null; token: string | null };

export declare function canBuy(): Promise<boolean>;
export declare function askStore(): Promise<StoreAnswer>;
