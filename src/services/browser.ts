import * as WebBrowser from 'expo-web-browser';

/*
 * In-app browser (T26). The only module that imports `expo-web-browser`: Chrome Custom Tabs on
 * Android, SFSafariViewController on iOS (Expo SDK 58 `openBrowserAsync`).
 */

/**
 * True only for an absolute `https://` URL with a host: never `http:`, `javascript:`, `file:`,
 * `intent:`, relative paths or text containing whitespace/control characters.
 */
export function isSafeExternalUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !/^https:\/\/[^\s/?#]+[^\s]*$/i.test(url)) {
    return false;
  }
  // Reject control characters (e.g. an embedded newline or NUL) anywhere in the URL.
  return !/[\u0000-\u001f\u007f]/.test(url);
}

/**
 * - `opened`: the browser was shown (Android reports `opened`; iOS resolves when it is closed).
 * - `invalid`: the URL is not a safe HTTPS URL, so nothing was opened.
 * - `failed`: the platform couldn't open it (rejected, or `locked` because another browser is
 *   still opening).
 */
export type OpenExternalUrlResult = 'opened' | 'invalid' | 'failed';

export type BrowserColors = {
  /** Toolbar background. */
  toolbarColor?: string;
  /** iOS: tint of the browser's controls. */
  controlsColor?: string;
};

/** Opens `url` in the in-app browser. Never throws; reports what happened instead. */
export async function openExternalUrl(url: unknown, colors: BrowserColors = {}): Promise<OpenExternalUrlResult> {
  if (!isSafeExternalUrl(url)) {
    return 'invalid';
  }
  try {
    const result = await WebBrowser.openBrowserAsync(url, { ...colors, dismissButtonStyle: 'close' });
    return result.type === WebBrowser.WebBrowserResultType.LOCKED ? 'failed' : 'opened';
  } catch {
    return 'failed';
  }
}
