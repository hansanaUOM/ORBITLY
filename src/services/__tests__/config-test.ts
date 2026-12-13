import * as config from '@/services/config';

type Config = typeof import('@/services/config');

const ORIGINAL_KEY = process.env.EXPO_PUBLIC_NASA_API_KEY;

/** Loads a fresh copy of the config module with `EXPO_PUBLIC_NASA_API_KEY` set to `value`. */
function loadConfigWith(value: string | undefined): Config {
  if (value === undefined) {
    delete process.env.EXPO_PUBLIC_NASA_API_KEY;
  } else {
    process.env.EXPO_PUBLIC_NASA_API_KEY = value;
  }
  let loaded: Config | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual<Config>('@/services/config');
  });
  if (!loaded) {
    throw new Error('config module did not load');
  }
  return loaded;
}

afterEach(() => {
  // Restore the real environment for other tests.
  if (ORIGINAL_KEY === undefined) {
    delete process.env.EXPO_PUBLIC_NASA_API_KEY;
  } else {
    process.env.EXPO_PUBLIC_NASA_API_KEY = ORIGINAL_KEY;
  }
});

describe('API base URLs', () => {
  it('exports the verified absolute HTTPS URLs', () => {
    expect(config.DUMMYJSON_BASE_URL).toBe('https://dummyjson.com');
    expect(config.SPACEFLIGHT_NEWS_BASE_URL).toBe('https://api.spaceflightnewsapi.net/v4');
    expect(config.NASA_APOD_URL).toBe('https://api.nasa.gov/planetary/apod');
  });

  it('has no trailing slashes, so endpoint paths can be appended as `${BASE}/path`', () => {
    [config.DUMMYJSON_BASE_URL, config.SPACEFLIGHT_NEWS_BASE_URL, config.NASA_APOD_URL].forEach((url) => {
      expect(url).toMatch(/^https:\/\//);
      expect(url).not.toMatch(/\/$/);
    });
  });
});

describe('NASA_API_KEY', () => {
  it('uses EXPO_PUBLIC_NASA_API_KEY when it is set', () => {
    expect(loadConfigWith('test-nasa-key-123').NASA_API_KEY).toBe('test-nasa-key-123');
  });

  it('falls back to DEMO_KEY when the variable is not defined', () => {
    expect(loadConfigWith(undefined).NASA_API_KEY).toBe('DEMO_KEY');
  });

  it('falls back to DEMO_KEY when the variable is empty, as in a copied .env.example', () => {
    expect(loadConfigWith('').NASA_API_KEY).toBe('DEMO_KEY');
    expect(loadConfigWith('   ').NASA_API_KEY).toBe('DEMO_KEY');
  });

  it('ignores surrounding whitespace in a configured key', () => {
    expect(loadConfigWith('  test-nasa-key-123 \n').NASA_API_KEY).toBe('test-nasa-key-123');
  });
});

describe('resolveNasaApiKey', () => {
  it.each([
    [undefined, 'DEMO_KEY'],
    ['', 'DEMO_KEY'],
    [' \t', 'DEMO_KEY'],
    ['abc123', 'abc123'],
  ])('resolves %p to %p', (input, expected) => {
    expect(config.resolveNasaApiKey(input)).toBe(expected);
  });
});
