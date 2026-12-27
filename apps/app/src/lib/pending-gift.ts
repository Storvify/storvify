import { pendingLink } from './pending-link';

// Gavekoden bag et gavebevis.
export const { get: getPendingGift, set: setPendingGift } = pendingLink('sv_pending_gift');
