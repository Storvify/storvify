import { useBookTopics, useUpdateTopics } from '@storvify/api-client';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FADE_ABOVE, FlowBackBar, STORY_WIDTH } from '../../components/book/flow';
import { TopicList } from '../../components/book/topic-list';
import { inBookOrder } from '../../components/book/topic-order';
import { BookSummary, BookSummaryBar } from '../../components/book/topic-overview';
import { FormError } from '../../components/ui/form-error';
import { useI18n } from '../../i18n/i18n';

// "Ret emner" fra storyflowet, i samme opbygning som opsætningens "Jeg vælger
// selv": kataloget og "Din bog" side om side, hvor emnerne trækkes i bogens
// rækkefølge. Emner med svar er låst, så intet svar forsvinder.
export function Topics() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const catalog = useBookTopics(id, locale);
  const update = useUpdateTopics(id, locale);
  const [selected, setSelected] = useState<string[] | null>(null);

  if (catalog.isPending) return null;
  if (catalog.error || !catalog.data.editable) return <Navigate to={`/books/${id}`} replace />;
  const { topics, min, max } = catalog.data;
  const chosen =
    selected ??
    inBookOrder(
      topics.filter((topic) => topic.selected).map((topic) => topic.key),
      catalog.data.order,
    );
  const valid = chosen.length >= min && chosen.length <= max;

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar to={`/books/${id}/story`} label={t('topics.back')} width={STORY_WIDTH} />
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 sm:px-8 lg:px-12 ${STORY_WIDTH}`}>
        <section className="sv-step-in mt-6 flex flex-1 flex-col lg:mt-14">
          <h1 className="sv-display text-[32px] leading-tight lg:text-[44px]">
            {t('topics.title')}
          </h1>
          <p className="mt-2 text-[17px] leading-relaxed sv-muted lg:mt-3 lg:text-[19px]">
            {t('topics.lead')}
          </p>
          <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-12 xl:grid-cols-[minmax(0,1fr)_440px] xl:gap-16">
            <TopicList topics={topics} selected={chosen} onChange={setSelected} max={max} />
            {/* På mobil står "Din bog" øverst, så rækkefølgen ses først. På desktop
                står den til højre; self-stretch holder dens sticky virksom. */}
            <div className="order-first lg:order-none lg:self-stretch">
              <BookSummary
                topics={topics}
                selected={chosen}
                min={min}
                max={max}
                onChange={setSelected}
              />
            </div>
          </div>
        </section>

        {/* Knappen står fast nederst, og valgene toner ud bag den (som i opsætningen). */}
        <div className={`sticky bottom-0 -mx-4 mt-8 flex flex-col gap-4 bg-base-100 px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:mx-0 lg:mt-10 lg:items-end lg:px-0 ${FADE_ABOVE}`}>
          {update.isError && <FormError>{t('flow.error')}</FormError>}
          <BookSummaryBar topics={topics} selected={chosen} min={min} max={max} />
          <button
            type="button"
            disabled={!valid || update.isPending}
            onClick={() =>
              update.mutate({ topics: chosen }, { onSuccess: () => navigate(`/books/${id}/story`) })
            }
            className="btn btn-primary btn-lg w-full text-lg font-medium lg:w-auto lg:px-10"
          >
            {update.isPending && <span className="loading loading-spinner loading-sm" />}
            {t('topics.save')}
          </button>
        </div>
      </main>
    </div>
  );
}
