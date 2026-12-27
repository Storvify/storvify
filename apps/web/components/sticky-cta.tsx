'use client';

import { useEffect, useState } from 'react';

// Knappen nederst på mobilen. Den kommer frem, når toppens knapper er rullet
// væk, og går igen, når footeren med sin egen knap kan ses.
export function StickyCta({ href, label }: { href: string; label: string }) {
  const [pastHero, setPastHero] = useState(false);
  const [atFooter, setAtFooter] = useState(false);

  useEffect(() => {
    const hero = document.getElementById('hero-actions');
    const footer = document.querySelector('footer');
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === footer) setAtFooter(entry.isIntersecting);
        else setPastHero(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
      }
    });
    if (hero) observer.observe(hero);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const shown = pastHero && !atFooter;

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 bg-base-100 px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-18px_rgba(69,6,42,0.35)] transition-[translate,visibility] duration-300 ease-out motion-reduce:transition-none sm:hidden ${
        shown ? 'visible translate-y-0' : 'invisible translate-y-full'
      }`}
    >
      <a href={href} className="btn btn-primary btn-lg h-14 w-full font-bold">
        {label}
      </a>
    </div>
  );
}
