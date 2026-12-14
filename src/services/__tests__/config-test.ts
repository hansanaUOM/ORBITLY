import * as config from '@/services/config';

describe('API base URLs', () => {
  it('exports the verified absolute HTTPS URLs', () => {
    expect(config.DUMMYJSON_BASE_URL).toBe('https://dummyjson.com');
    expect(config.SPACEFLIGHT_NEWS_BASE_URL).toBe('https://api.spaceflightnewsapi.net/v4');
    expect(config.NASA_APOD_BASE_URL).toBe('https://science.nasa.gov/wp-json/wp/v2/apod-basic');
  });

  it('has no trailing slashes, so endpoint paths can be appended as `${BASE}/path`', () => {
    [config.DUMMYJSON_BASE_URL, config.SPACEFLIGHT_NEWS_BASE_URL, config.NASA_APOD_BASE_URL].forEach((url) => {
      expect(url).toMatch(/^https:\/\//);
      expect(url).not.toMatch(/\/$/);
    });
  });

  it('no longer uses the retired api.nasa.gov APOD endpoint or any API key (T22)', () => {
    expect(Object.keys(config).sort()).toEqual(['DUMMYJSON_BASE_URL', 'NASA_APOD_BASE_URL', 'SPACEFLIGHT_NEWS_BASE_URL']);
    expect(config.NASA_APOD_BASE_URL).not.toContain('api.nasa.gov');
  });
});
