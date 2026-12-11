import { describe, expect, it } from 'vitest';
import { draftProfiles, postLink, profileLink } from './social-posts';

describe('postLink', () => {
  it('sætter kampagnens navn som slug i utm_campaign, ellers organic', () => {
    const id = '00000000-0000-4000-8000-000000000001';
    const withCampaign = new URL(postLink('https://storvify.dk', 'facebook', id, 'Jul på Ærø 2026'));
    expect(withCampaign.searchParams.get('utm_campaign')).toBe('jul-paa-aeroe-2026');
    expect(withCampaign.searchParams.get('utm_content')).toBe(id);

    expect(new URL(postLink('https://storvify.dk', 'facebook', id)).searchParams.get('utm_campaign')).toBe('organic');
  });
});

describe('profileLink', () => {
  it('bruger profilens landing og sætter profilen i utm_term', () => {
    const urls = { da: 'https://storvify.dk', en: 'https://storvify.com' };
    const link = new URL(profileLink(urls, 'en', 'facebook', '00000000-0000-4000-8000-000000000001', 'Jul 2026'));
    expect(link.origin).toBe('https://storvify.com');
    expect(link.searchParams.get('utm_term')).toBe('en');
    expect(link.searchParams.get('utm_campaign')).toBe('jul-2026');
  });
});

describe('draftProfiles', () => {
  it('laver et udkast til en kampagne kun på kampagnens profiler, ellers på begge', () => {
    expect(draftProfiles(['da'])).toEqual(['da']);
    expect(draftProfiles(null)).toEqual(['da', 'en']);
  });
});
