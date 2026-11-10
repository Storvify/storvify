import { describe, expect, it } from 'vitest';
import { parseUserAgent } from './session';

describe('enheder i indstillinger', () => {
  it('genkender browser og enhed, også når user-agenten nævner flere browsere', () => {
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
      ),
    ).toEqual({ browser: 'Edge', os: 'Windows', kind: 'computer' });
    expect(
      parseUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      ),
    ).toEqual({ browser: 'Safari', os: 'iOS', kind: 'phone' });
    expect(
      parseUserAgent(
        'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
      ),
    ).toEqual({ browser: 'Chrome', os: 'Android', kind: 'tablet' });
  });

  it('en ukendt eller manglende user-agent giver ingen gæt', () => {
    expect(parseUserAgent(null)).toEqual({ browser: null, os: null, kind: null });
    expect(parseUserAgent('curl/8.0')).toEqual({ browser: null, os: null, kind: null });
  });
});
