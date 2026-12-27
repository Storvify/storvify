import { pendingLink } from './pending-link';

// Linket til en voksen, der er bedt om at betale for en bog.
export const { get: getPendingPayer, set: setPendingPayer } = pendingLink('sv_pending_payer');
