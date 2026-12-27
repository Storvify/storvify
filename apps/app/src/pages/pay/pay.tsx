import { hasStatus, useDeclinePayableBook, usePayableBook } from '@storvify/api-client';
import { formatPrice, pagesPrice, type PayableBook } from '@storvify/shared';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { BuySummary } from '../../components/book/buy-summary';
import { FlowBackBar, STORY_WIDTH } from '../../components/book/flow';
import { CardIcon } from '../../components/icons';
import { FormError } from '../../components/ui/form-error';
import { PublicNotice, PublicPage } from '../../components/ui/public-page';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { BuyTitle, Payment, SecureNote } from '../book/buy';

// En voksen betaler for en andens bog (docs/DOMAIN.md, "En voksen betaler"):
// titel, pris og hvem der spørger, aldrig indholdet. Længden er valgt. Stripe
// sender tilbage hertil med ?paid=1, og siden venter på webhooken.
export function Pay() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const returned = useSearchParams()[0].get('paid') === '1';
  const { data: book, error, isPending } = usePayableBook(id, { awaitingPayment: returned });

  if (isPending) return <LoadingScreen />;
  if (hasStatus(error, 403)) return <PublicNotice icon={CardIcon} title={t('payer.young')} lead={t('payer.youngLead')} signedIn />;
  if (hasStatus(error, 404)) return <PublicNotice icon={CardIcon} title={t('payer.unknown')} lead={t('payer.unknownLead')} signedIn />;
  if (!book) return <PublicNotice icon={CardIcon} title={t('invite.error')} signedIn />;
  if (book.paid || returned || book.paymentPending) return <Done book={book} />;
  return <PayPage book={book} />;
}

function Done({ book }: { book: PayableBook }) {
  const { t } = useI18n();
  const lead = !book.paid
    ? t('payer.waitingLead')
    : book.fromName
      ? t('payer.thanksLead', { from: book.fromName })
      : t('payer.thanksLeadNoName');
  return (
    <PublicPage signedIn>
      <div role="status" className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight sm:text-5xl">{t(book.paid ? 'payer.thanks' : 'payer.waiting')}</h1>
        <p className="sv-muted text-19">{lead}</p>
      </div>
      {book.paid && (
        <Link to="/orders" className="btn border-0 bg-base-200 hover:bg-base-300 h-14 self-start rounded-full px-7 text-17 font-bold">
          {t('account.orders')}
        </Link>
      )}
    </PublicPage>
  );
}

function PayPage({ book }: { book: PayableBook }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const decline = useDeclinePayableBook(book.id);
  const base = book.basePrice;
  if (!base) return <PublicNotice icon={CardIcon} title={t('invite.error')} signedIn />;
  const money = (amount: number) => formatPrice({ amount, currency: base.currency }, book.locale);
  const due = pagesPrice(base.amount, book.pages);
  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar to="/" label={t('nav.toLibrary')} width={STORY_WIDTH} title={<BuyTitle />} action={<SecureNote />} />
      <main
        className={`mx-auto flex w-full flex-1 flex-col gap-7 px-4 pt-6 pb-16 sm:px-8 lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:content-start lg:items-start lg:gap-x-20 lg:px-12 lg:pt-12 lg:pb-24 ${STORY_WIDTH}`}
      >
        <header className="flex flex-col gap-2.5 lg:col-span-2">
          <h1 className="sv-display text-[32px] leading-tight [overflow-wrap:anywhere] lg:text-[44px]">
            {book.fromName ? t('payer.from', { from: book.fromName }) : t('payer.fromNoName')}
          </h1>
          <p className="max-w-2xl text-lg text-pretty">
            {book.fromName ? t('payer.lead', { from: book.fromName }) : t('payer.leadNoName')}
          </p>
        </header>
        <div className="flex flex-col gap-5 max-lg:order-2">
          <Payment id={book.id} pages={book.pages} useCredit={false} due={money(due)} locale={book.locale} />
          {decline.isError && <FormError>{t('invite.acceptError')}</FormError>}
          <button
            type="button"
            disabled={decline.isPending}
            onClick={() => decline.mutate(undefined, { onSuccess: () => navigate('/', { replace: true }) })}
            className="btn btn-ghost btn-lg text-17"
          >
            {t('payer.decline')}
          </button>
        </div>
        <BuySummary
          title={book.title}
          cover={book.coverColor}
          pages={book.pages}
          base={base.amount}
          due={due}
          money={money}
          className="max-lg:order-1"
        />
      </main>
    </div>
  );
}
