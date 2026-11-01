import { LocaleSchema } from '@storvify/shared';
import { content } from '@/lib/content';
import Image from 'next/image';
import { ENV } from 'varlock/env';
import logo from '../assets/logo.png';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = LocaleSchema.parse((await params).locale);
  const t = content[locale];

  return (
    <main className="mx-auto max-w-4xl px-4">
      <header className="flex items-center justify-between py-4">
        <Image src={logo} alt="Storvify" className="h-7 w-auto" priority />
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
    </main>
  );
}
