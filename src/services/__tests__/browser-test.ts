import * as WebBrowser from 'expo-web-browser';

import { isSafeExternalUrl, openExternalUrl } from '@/services/browser';

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserResultType: { OPENED: 'opened', CANCEL: 'cancel', DISMISS: 'dismiss', LOCKED: 'locked' },
}));

const openBrowserAsync = WebBrowser.openBrowserAsync as jest.MockedFunction<typeof WebBrowser.openBrowserAsync>;

beforeEach(() => {
  openBrowserAsync.mockReset();
});

describe('isSafeExternalUrl', () => {
  it.each([
    'https://science.nasa.gov/image-article/apod-2026-december-13-geminid-meteors-over-magic-telescopes/',
    'https://spacepolicyonline.com/news/whats-happening-in-space-policy-december-13-19-2026/',
    'https://apod.nasa.gov/apod/ap261213.html',
    'HTTPS://EXAMPLE.COM/a?b=c#d',
  ])('accepts %p', (url) => {
    expect(isSafeExternalUrl(url)).toBe(true);
  });

  it.each([
    'http://spacepolicyonline.com/news/',
    'javascript:alert(1)',
    'file:///data/user/0/secrets',
    'intent://scan/#Intent;scheme=zxing;end',
    'data:text/html,<script>alert(1)</script>',
    'https://',
    'https:///path-only',
    '//example.com/protocol-relative',
    '/relative/path',
    'https://exa mple.com/',
    'https://example.com/\nhttps://evil.example/',
    'https://example.com/\u0000',
    ' https://example.com/',
    '',
    null,
    undefined,
    42,
  ])('rejects %p', (url) => {
    expect(isSafeExternalUrl(url)).toBe(false);
  });
});

describe('openExternalUrl', () => {
  const URL = 'https://science.nasa.gov/image-article/apod-2026-december-13-geminid-meteors-over-magic-telescopes/';

  it('opens a safe URL in the in-app browser with the given colours', async () => {
    openBrowserAsync.mockResolvedValue({ type: WebBrowser.WebBrowserResultType.OPENED });

    await expect(openExternalUrl(URL, { toolbarColor: '#151A2D', controlsColor: '#8C7CFF' })).resolves.toBe('opened');

    expect(openBrowserAsync).toHaveBeenCalledTimes(1);
    expect(openBrowserAsync).toHaveBeenCalledWith(URL, {
      toolbarColor: '#151A2D',
      controlsColor: '#8C7CFF',
      dismissButtonStyle: 'close',
    });
  });

  it.each([WebBrowser.WebBrowserResultType.CANCEL, WebBrowser.WebBrowserResultType.DISMISS])(
    'treats iOS %p (the user closed the browser) as opened',
    async (type) => {
      openBrowserAsync.mockResolvedValue({ type });

      await expect(openExternalUrl(URL)).resolves.toBe('opened');
    }
  );

  it('reports "failed" when another browser is still opening (locked)', async () => {
    openBrowserAsync.mockResolvedValue({ type: WebBrowser.WebBrowserResultType.LOCKED });

    await expect(openExternalUrl(URL)).resolves.toBe('failed');
  });

  it('reports "failed" instead of throwing when the browser cannot be opened', async () => {
    openBrowserAsync.mockRejectedValue(new Error('No browser available'));

    await expect(openExternalUrl(URL)).resolves.toBe('failed');
  });

  it.each(['javascript:alert(1)', 'http://example.com/', 'file:///etc/passwd', '', null])(
    'never calls the browser for an unsafe URL (%p)',
    async (url) => {
      await expect(openExternalUrl(url)).resolves.toBe('invalid');

      expect(openBrowserAsync).not.toHaveBeenCalled();
    }
  );
});
