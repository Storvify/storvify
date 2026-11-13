import { LocaleSchema } from '@storvify/shared';
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { content } from '@/lib/content';

// Delebilledet til gavesiden: gavebeviset på den lyse flade. Det er det
// billede, en delt adresse viser, fx på en ønskeliste. Billedet laves ved
// build (siderne under [locale] er statiske), så skrifterne læses fra disken.
export const giftOgSize = { width: 1200, height: 630 };

const PLUM = '#45062A';
const CREME = '#FCF6EA';
const PINK = '#FFD0CB';

function font(pkg: string, file: string) {
  return readFile(path.join(process.cwd(), 'node_modules/@fontsource', pkg, 'files', file));
}

export async function giftOgImage({ params }: { params: Promise<{ locale: string }> }) {
  const card = content[LocaleSchema.parse((await params).locale)].giftPage.card;
  const [sans, sansBold, display] = await Promise.all([
    font('dm-sans', 'dm-sans-latin-400-normal.woff'),
    font('dm-sans', 'dm-sans-latin-700-normal.woff'),
    font('nunito', 'nunito-latin-700-normal.woff'),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: CREME,
          fontFamily: 'DM Sans',
        }}
      >
        <div
          style={{
            width: 800,
            height: 500,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '50px 56px',
            borderRadius: 30,
            transform: 'rotate(-3deg)',
            color: CREME,
            background: `linear-gradient(160deg, ${PLUM} 0%, ${PLUM} 40%, #A01C47 85%, #C4234F 110%)`,
            boxShadow: '0 40px 60px -30px rgba(69, 6, 42, 0.6)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: 'Nunito', fontSize: 44, color: PINK, letterSpacing: -1 }}>
              Storvify
            </span>
            <span
              style={{ fontSize: 18, color: PINK, letterSpacing: 2.4, textTransform: 'uppercase' }}
            >
              {card.title}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 600 }}>
            <span style={{ fontSize: 24, color: PINK, marginBottom: 12 }}>
              {card.to} {card.toName}
            </span>
            <span style={{ fontSize: 58, lineHeight: 1.06, letterSpacing: -1.7 }}>
              {card.slogan1}
            </span>
            <span style={{ fontSize: 58, lineHeight: 1.06, letterSpacing: -1.7, color: '#FF8A80' }}>
              {card.slogan2}
            </span>
          </div>
          <span style={{ fontSize: 22, opacity: 0.8 }}>
            {card.from} {card.fromName}
          </span>
        </div>
      </div>
    ),
    {
      ...giftOgSize,
      fonts: [
        { name: 'DM Sans', data: sans, weight: 400, style: 'normal' },
        { name: 'DM Sans', data: sansBold, weight: 700, style: 'normal' },
        { name: 'Nunito', data: display, weight: 700, style: 'normal' },
      ],
    },
  );
}
