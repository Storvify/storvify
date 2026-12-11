import type { Book } from '@storvify/shared';

// Appens adresser med et id i. router.tsx bygger sine ruter med de samme
// funktioner (med `:id` osv.), så et segment kun står ét sted.

/** Bogens undersider: `/books/<bog>/<side>`. */
export type BookPage =
  | 'setup'
  | 'story'
  | 'interview'
  | 'topics'
  | 'memories'
  | 'facts'
  | 'outline'
  | 'review'
  | 'answers'
  | 'sample'
  | 'buy'
  | 'read'
  | 'listen'
  | 'voicing';

/**
 * Bogens adresse: `/books/<kode>`, eller uuid'en for en bog, der endnu ikke
 * har en kode. Api'en tager imod begge. En tekst bruges, som den er (id'et fra
 * adressen, eller `:id` i router.tsx).
 */
export function bookPath(book: string | Pick<Book, 'id' | 'code'>, page?: BookPage, sub?: string | number): string {
  const base = `/books/${typeof book === 'string' ? book : (book.code ?? book.id)}`;
  return [base, page, sub].filter((part) => part !== undefined).join('/');
}

/** Opsætningen af en ny bog, evt. på et bestemt trin. */
export function newBookPath(step?: string): string {
  return step === undefined ? '/books/create' : `/books/create/${step}`;
}

export const giftPath = (id: string) => `/gifts/${id}`;
/** Siden, hvor modtageren indløser et gavekort. */
export const giftRedeemPath = (code: string) => `/gift/${code}`;
export const invitePath = (token: string) => `/invite/${token}`;
export const orderPath = (id: string) => `/orders/${id}`;
export const casePath = (number: string | number) => `/help/cases/${number}`;
