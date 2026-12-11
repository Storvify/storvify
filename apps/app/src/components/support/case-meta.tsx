import type { CustomerCase } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../ui/spaced';

// Sagens status og linjen med nummer, emne og dato: på sagen og i listen
// under Hjælp.

/** Nummer (kun når det ikke står i emnet), emne og dato. */
function useMetaParts(item: CustomerCase, date: 'created' | 'last'): (string | null)[] {
  const { t, locale } = useI18n();
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    new Date(date === 'created' ? item.createdAt : item.lastMessageAt),
  );
  return [
    item.subject.includes(`#${item.number}`) ? null : `#${item.number}`,
    item.topic ? t(`contact.topic.${item.topic}`) : t('cases.mail'),
    t(date === 'created' ? 'cases.created' : 'cases.lastMessage', { date: day }),
  ];
}

/** Status, emne og dato i listen under Hjælp. */
export function CaseMeta({
  item,
  date = 'created',
}: {
  item: CustomerCase;
  date?: 'created' | 'last';
}) {
  const parts = useMetaParts(item, date);
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StatusBadge status={item.status} />
      <Spaced>{parts}</Spaced>
    </span>
  );
}

const badgeClass: Record<CustomerCase['status'], string> = {
  waiting: 'badge-neutral',
  answered: 'badge-primary',
  closed: 'badge-ghost',
};

export function StatusBadge({ status }: { status: CustomerCase['status'] }) {
  const { t } = useI18n();
  return (
    <span className={`badge ${badgeClass[status]} font-bold`}>{t(`cases.status.${status}`)}</span>
  );
}
