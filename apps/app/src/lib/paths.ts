// Appens adresser med et id i. router.tsx bygger sine ruter med de samme
// funktioner (med `:id` osv.), så et segment kun står ét sted. Bogens adresser
// deles med apps/mobile og står i @storvify/shared (book-paths.ts).
export { bookPath, newBookPath, type BookPage } from '@storvify/shared';

export const giftPath = (id: string) => `/gifts/${id}`;
/** Siden, hvor modtageren indløser et gavekort. */
export const giftRedeemPath = (code: string) => `/gift/${code}`;
export const invitePath = (token: string) => `/invite/${token}`;
/** Linket i mailen til en voksen, der er bedt om at betale. */
export const payLinkPath = (token: string) => `/pay/${token}`;
export const orderPath = (id: string) => `/orders/${id}`;
export const casePath = (number: string | number) => `/help/cases/${number}`;
