import { pendingLink } from './pending-link';

// Invitationen til at læse en bog. Den åbner i en modal på biblioteket (InviteDialog).
export const { get: getPendingInvite, set: setPendingInvite } = pendingLink('sv_pending_invite');
