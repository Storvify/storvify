import { useI18n } from '../i18n/i18n';

/**
 * Tallet på et menupunkt eller en fane: det, der venter på os, eller det
 * ulæste. Vises ikke ved 0. Skærmlæsere hører "3 venter" eller "3 ulæste".
 */
export function CountBadge({
  count,
  kind = 'waiting',
  className = '',
}: {
  count: number;
  kind?: 'waiting' | 'unread';
  className?: string;
}) {
  const { t } = useI18n();
  if (count <= 0) return null;
  return (
    <span
      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-secondary px-2 text-[13px] font-bold tabular-nums text-secondary-content ${className}`}
    >
      <span aria-hidden>{count > 99 ? '99+' : count}</span>
      <span className="sr-only">
        {t(kind === 'waiting' ? 'nav.waiting' : 'nav.unread', { count })}
      </span>
    </span>
  );
}
