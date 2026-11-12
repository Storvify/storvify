import { useBookTopics, useUpdateTopics } from '@storvify/api-client';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FlowBackBar } from '../../components/book/flow';
import { TopicList } from '../../components/book/topic-list';
import { inBookOrder, TopicOrder } from '../../components/book/topic-order';
import { FormError } from '../../components/ui/form-error';
import { useI18n } from '../../i18n/i18n';

// "Ret emner" fra storyflowet: bogens emner kan vælges til og fra, mens bogen
// er i interviewet, og lægges i en ny rækkefølge bagefter. Emner med svar er
// låst, så intet svar forsvinder.
export function Topics() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const catalog = useBookTopics(id, locale);
  const update = useUpdateTopics(id, locale);
  const [selected, setSelected] = useState<string[] | null>(null);
  const [ordering, setOrdering] = useState(false);
  const [order, setOrder] = useState<string[]>([]);

  if (catalog.isPending) return null;
  if (catalog.error || !catalog.data.editable) return <Navigate to={`/books/${id}`} replace />;
  const { topics, min, max } = catalog.data;
  const chosen =
    selected ??
    inBookOrder(topics.filter((topic) => topic.selected).map((topic) => topic.key), catalog.data.order);
  const valid = chosen.length >= min && chosen.length <= max;
  const bookOrder = inBookOrder(chosen, order.length > 0 ? order : catalog.data.order);

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar
        to={`/books/${id}/story`}
        label={t('topics.back')}
        width="max-w-md md:max-w-2xl lg:max-w-3xl"
      />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 sm:px-8 md:max-w-2xl lg:max-w-3xl lg:px-12">
        <section className="sv-step-in mt-6 flex flex-1 flex-col lg:mt-14">
          <h1 className="sv-display text-[32px] leading-tight lg:text-[44px]">
            {t(ordering ? 'flow.order.title' : 'topics.title')}
          </h1>
          <p className="mt-2 text-[17px] leading-relaxed sv-muted lg:mt-3 lg:text-[19px]">
            {t(ordering ? 'flow.order.lead' : 'topics.lead')}
          </p>
          {ordering ? (
            <div className="mt-6 lg:mt-9">
              <TopicOrder topics={topics} order={bookOrder} onChange={setOrder} />
            </div>
          ) : (
            <>
              <div className="mt-6 lg:mt-9">
                <TopicList topics={topics} selected={chosen} onChange={setSelected} max={max} />
              </div>
              <p role="status" className="mt-4 text-[15px] sv-muted">
                {t('topics.count', { count: chosen.length, min, max })}
              </p>
            </>
          )}
        </section>

        <div className="sticky bottom-0 -mx-4 mt-8 flex flex-col gap-4 bg-base-100 px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:mx-0 lg:items-end lg:px-0">
          {update.isError && <FormError>{t('flow.error')}</FormError>}
          {ordering ? (
            <div className="flex flex-col-reverse gap-2 lg:flex-row lg:items-center lg:gap-4">
              <button
                type="button"
                onClick={() => setOrdering(false)}
                className="btn btn-ghost btn-lg text-base font-medium"
              >
                {t('flow.order.back')}
              </button>
              <button
                type="button"
                disabled={update.isPending}
                onClick={() =>
                  update.mutate({ topics: bookOrder }, { onSuccess: () => navigate(`/books/${id}/story`) })
                }
                className="btn btn-primary btn-lg w-full text-lg font-medium lg:w-auto lg:px-10"
              >
                {update.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('topics.save')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!valid}
              onClick={() => setOrdering(true)}
              className="btn btn-primary btn-lg w-full text-lg font-medium lg:w-auto lg:px-10"
            >
              {t('flow.next')}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
