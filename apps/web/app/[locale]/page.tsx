import { LocaleSchema } from '@storvify/shared';
import { content } from '@/lib/content';
import { ENV } from 'varlock/env';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = LocaleSchema.parse((await params).locale);
  const t = content[locale];

  return (
    <main className="mx-auto max-w-4xl px-4">
      <header className="flex items-center justify-between py-4">
        <span className="font-semibold">Storvify</span>
        <a href={`${ENV.APP_URL}/login`} className="text-sm text-stone-600">
          {t.login}
        </a>
      </header>
      <section className="py-24 text-center">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{t.hero.heading}</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-stone-600">{t.description}</p>
        <a
          href={ENV.APP_URL}
          className="mt-8 inline-block rounded-full bg-stone-900 px-6 py-3 text-white"
        >
          {t.hero.cta}
        </a>
      </section>

      <section id="pricing" className="py-16">
        <h2 className="mb-6 text-2xl font-semibold">{t.pricing.heading}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {t.pricing.plans.map((plan) => (
            <div key={plan.name} className="rounded-xl border border-stone-200 bg-white p-6">
              <h3 className="font-medium">{plan.name}</h3>
              <p className="mt-1 text-2xl font-semibold">{plan.price}</p>
              <ul className="mt-4 space-y-1 text-sm text-stone-600">
                {plan.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="py-16">
        <h2 className="mb-6 text-2xl font-semibold">{t.faq.heading}</h2>
        <dl className="space-y-4">
          {t.faq.items.map((item) => (
            <div key={item.q}>
              <dt className="font-medium">{item.q}</dt>
              <dd className="text-stone-600">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
