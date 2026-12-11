import { useCampaigns, useChangeCampaign } from '@storvify/api-client';
import { CAMPAIGN_TITLE_MAX, CAMPAIGN_BRIEF_MAX, PostProfileSchema, type AdminCampaign, type PostProfile } from '@storvify/shared';
import { useRef, useState, type FormEvent } from 'react';
import { Card } from '../components/card';
import { DatePicker } from '../components/date-picker';
import { CircleCheckIcon, CircleIcon, PlusIcon } from '../components/icons';
import { RowsSkeleton } from '../components/skeleton';
import { badgeClass, LoadState, MutationError, toggleChip } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { CalendarHeader } from '../components/social-header';
import { localDay } from '../lib/dates';
import { formatDate } from '../lib/format';
import { Spaced } from '../components/spaced';

type Phase = 'active' | 'upcoming' | 'ended';

const phaseTone: Record<Phase, string> = {
  active: 'bg-success/20',
  upcoming: 'bg-primary/15',
  ended: 'bg-base-300',
};

// Kampagner: et tema i en periode, fx julen. Torsdagens AI-udkast til en uge,
// perioden rammer, handler for omkring halvdelens vedkommende om kampagnen.
// Formularen åbnes med "Ny kampagne" eller "Ret", så listen står øverst.
export function SocialCampaigns() {
  const { t, locale } = useI18n();
  const list = useCampaigns();
  const { create, update, remove } = useChangeCampaign();
  const today = localDay(new Date());
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState(today);
  const [profiles, setProfiles] = useState<PostProfile[]>(['da', 'en']);
  const [confirming, setConfirming] = useState<string | null>(null);
  // Formularen er åben; editing er kampagnen, den retter, og null en ny.
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const save = editing ? update : create;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  // Midt på dagen, så datoen er den samme i alle tidszoner.
  const day = (iso: string) => formatDate(`${iso}T12:00:00Z`, locale);
  const phase = (c: { startsOn: string; endsOn: string }): Phase =>
    c.endsOn < today ? 'ended' : c.startsOn > today ? 'upcoming' : 'active';

  function reset() {
    setOpen(false);
    setEditing(null);
    setTitle('');
    setBrief('');
    setStartsOn(today);
    setEndsOn(today);
    setProfiles(['da', 'en']);
  }

  function startEdit(campaign: AdminCampaign) {
    setOpen(true);
    setEditing(campaign.id);
    setTitle(campaign.title);
    setBrief(campaign.brief);
    setStartsOn(campaign.startsOn);
    setEndsOn(campaign.endsOn);
    setProfiles(campaign.profiles);
    // Formularen findes først efter næste render.
    requestAnimationFrame(() =>
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const input = { title: title.trim(), brief: brief.trim(), startsOn, endsOn, profiles };
    if (editing) update.mutate({ id: editing, input }, { onSuccess: reset });
    else create.mutate(input, { onSuccess: reset });
  }

  return (
    <div className="space-y-6">
      <CalendarHeader
        action={
          !open && (
            <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
              <PlusIcon className="size-[18px]" />
              {t('campaigns.new')}
            </button>
          )
        }
      />
      {open && (
        <Card title={t(editing ? 'campaigns.edit' : 'campaigns.new')}>
          <form ref={formRef} onSubmit={submit} className="scroll-mt-36 space-y-4">
            <label className="block space-y-2">
              <span className="block font-medium">{t('campaigns.title')}</span>
              <input
                required
                maxLength={CAMPAIGN_TITLE_MAX}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t('campaigns.titlePlaceholder')}
                className="input w-full"
              />
            </label>
            <label className="block space-y-2">
              <span className="block font-medium">{t('campaigns.brief')}</span>
              <textarea
                required
                maxLength={CAMPAIGN_BRIEF_MAX}
                rows={4}
                value={brief}
                onChange={(event) => setBrief(event.target.value)}
                placeholder={t('campaigns.briefPlaceholder')}
                className="textarea w-full"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="campaign-from" className="block font-medium">
                  {t('campaigns.from')}
                </label>
                <DatePicker
                  id="campaign-from"
                  value={startsOn}
                  onChange={(value) => {
                    setStartsOn(value);
                    if (endsOn < value) setEndsOn(value);
                  }}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="campaign-to" className="block font-medium">
                  {t('campaigns.to')}
                </label>
                <DatePicker id="campaign-to" value={endsOn} min={startsOn} onChange={setEndsOn} />
              </div>
            </div>
            <div className="space-y-2">
              <span id="campaign-profiles" className="block font-medium">
                {t('social.profiles')}
              </span>
              <div
                role="group"
                aria-labelledby="campaign-profiles"
                className="flex flex-wrap gap-2"
              >
                {PostProfileSchema.options.map((profile) => {
                  const selected = profiles.includes(profile);
                  const Mark = selected ? CircleCheckIcon : CircleIcon;
                  return (
                    <button
                      key={profile}
                      type="button"
                      aria-pressed={selected}
                      // Mindst én profil.
                      disabled={selected && profiles.length === 1}
                      onClick={() =>
                        setProfiles(
                          PostProfileSchema.options.filter((p) =>
                            p === profile ? !selected : profiles.includes(p),
                          ),
                        )
                      }
                      className={toggleChip}
                    >
                      {t(`social.profileName.${profile}`)}
                      <Mark className="size-5" />
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="sv-muted text-[14px]">{t('campaigns.hint')}</p>
            <div className="flex items-center justify-end gap-3">
              <MutationError show={save.isError} className="mr-auto" />
              <button type="button" className="btn btn-ghost" onClick={reset}>
                {t('campaigns.cancel')}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!title.trim() || !brief.trim() || save.isPending}
              >
                {save.isPending && <span className="loading loading-spinner loading-sm" />}
                {t(editing ? 'campaigns.save' : 'campaigns.add')}
              </button>
            </div>
          </form>
        </Card>
      )}
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (list.data.items.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">{t('campaigns.empty')}</p>
          </Card>
        ) : (
          <ul className="divide-y divide-base-300 rounded-box border border-base-300 bg-base-200">
            {list.data.items.map((campaign) => (
              <li key={campaign.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{campaign.title}</span>
                    <span className={`${badgeClass} ${phaseTone[phase(campaign)]}`}>
                      {t(`campaigns.phase.${phase(campaign)}`)}
                    </span>
                  </p>
                  <p className="sv-muted text-[14px]">
                    <Spaced>
                      {t('campaigns.period', {
                        from: day(campaign.startsOn),
                        to: day(campaign.endsOn),
                      })}
                      {campaign.profiles.map((p) => t(`social.profileName.${p}`)).join(', ')}
                    </Spaced>
                  </p>
                  <p className="text-[14px]">
                    <Spaced>
                      {t('campaigns.stats.planned', { planned: number.format(campaign.stats.planned) })}
                      {t('campaigns.stats.published', { published: number.format(campaign.stats.published) })}
                      {t('campaigns.stats.interactions', { interactions: number.format(campaign.stats.interactions) })}
                      {t('campaigns.stats.reach', { reach: number.format(campaign.stats.reach) })}
                    </Spaced>
                  </p>
                  <p className="whitespace-pre-line text-[15px]">{campaign.brief}</p>
                </div>
                {confirming === campaign.id ? (
                  <button
                    type="button"
                    className="btn btn-error btn-sm"
                    disabled={remove.isPending}
                    onClick={() =>
                      remove.mutate(campaign.id, { onSuccess: () => setConfirming(null) })
                    }
                  >
                    {t('campaigns.confirmDelete')}
                  </button>
                ) : (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => startEdit(campaign)}
                    >
                      {t('campaigns.editAction')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setConfirming(campaign.id)}
                    >
                      {t('campaigns.delete')}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
