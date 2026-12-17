import { describe, expect, it } from 'vitest';
import { brandFor, CreateBrandAssetSchema, type BrandAsset } from './brand-assets';

const asset = (id: string, over: Partial<BrandAsset>): BrandAsset => ({
  id,
  url: `https://cdn/${id}.png`,
  kind: 'logo',
  background: 'any',
  placement: null,
  description: id,
  ...over,
});

describe('brandFor', () => {
  it('bruger AI\'ens logo, når det passer til baggrunden, ellers et, der gør, og ellers intet', () => {
    const light = asset('light', { background: 'dark' }); // lyst logo til mørk baggrund
    const dark = asset('dark', { background: 'light' }); // mørkt logo til lys baggrund
    const choice = { logoId: 'light', accentId: '', backdropId: '', accentLevel: '', backdropLevel: '' };
    expect(brandFor([light, dark], choice, 'dark', false).logo).toBe(light.url);
    expect(brandFor([light, dark], choice, 'light', false).logo).toBe(dark.url);
    expect(brandFor([light], choice, 'light', false).logo).toBe('');
  });

  it('bruger et logo lavet til baggrunden frem for et til begge, også når AI\'en valgte det til begge', () => {
    const both = asset('both', { background: 'any' });
    const bordeaux = asset('bordeaux', { background: 'light' });
    const choice = { logoId: 'both', accentId: '', backdropId: '', accentLevel: '', backdropLevel: '' };
    expect(brandFor([both, bordeaux], choice, 'light', false).logo).toBe(bordeaux.url);
    expect(brandFor([both, bordeaux], choice, 'dark', false).logo).toBe(both.url);
  });

  it('giver elementerne synlighed efter de faste trin, og standarden ved ukendt trin', () => {
    const none = { logoId: '', accentId: '', backdropId: '' };
    const soft = brandFor([], { ...none, accentLevel: 'soft', backdropLevel: 'strong' }, 'dark', true);
    expect([soft.accentOpacity, soft.backdropOpacity]).toEqual([0.5, 0.28]);
    const unknown = brandFor([], { ...none, accentLevel: '', backdropLevel: 'loud' }, 'dark', true);
    expect([unknown.accentOpacity, unknown.backdropOpacity]).toEqual([1, 0.18]);
  });
});

describe('CreateBrandAssetSchema', () => {
  it('kræver placering på et element og ingen på et logo', () => {
    const base = {
      path: 'brand/00000000-0000-4000-8000-000000000000.png',
      description: 'Lille hjerte',
      background: 'any',
    };
    expect(CreateBrandAssetSchema.safeParse({ ...base, kind: 'element', placement: null }).success).toBe(false);
    expect(CreateBrandAssetSchema.safeParse({ ...base, kind: 'logo', placement: 'accent' }).success).toBe(false);
    expect(CreateBrandAssetSchema.safeParse({ ...base, kind: 'element', placement: 'accent' }).success).toBe(true);
  });
});
