import { useBookTopics, useUpdateTopics } from '@storvify/api-client';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FlowBackBar } from '../../components/book/flow';
import { TopicList } from '../../components/book/topic-list';
import { FormError } from '../../components/ui/form-error';
import { useI18n } from '../../i18n/i18n';

// "Ret emner" fra storyflowet: bogens emner kan vælges til og fra, mens bogen
// er i interviewet. Emner med svar er låst, så intet svar forsvinder.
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
  const chosen = selected ?? topics.filter((topic) => topic.selected).map((topic) => topic.key);
  const valid = chosen.length >= min && chosen.length <= max;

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
            {t('topics.title')}
          </h1>
          <p className="mt-2 text-[17px] leading-relaxed sv-muted lg:mt-3 lg:text-[19px]">
            {t('topics.lead')}
          </p>
          <div className="mt-6 lg:mt-9">
            <TopicList topics={topics} selected={chosen} onChange={setSelected} max={max} />
          </div>
          <p role="status" className="mt-4 text-[15px] sv-muted">
            {t('topics.count', { count: chosen.length, min, max })}
          </p>
        </section>

        <div className="sticky bottom-0 -mx-4 mt-8 flex flex-col gap-4 bg-base-100 px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:mx-0 lg:items-end lg:px-0">
          {update.isError && <FormError>{t('flow.error')}</FormError>}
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
