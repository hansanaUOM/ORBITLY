import { parseRegistrationNotice, REGISTERED_NOTICE } from '@/features/auth/registration-notice';

describe('parseRegistrationNotice', () => {
  it('accepts the registered notice with a valid username (trimmed)', () => {
    expect(parseRegistrationNotice({ notice: REGISTERED_NOTICE, username: ' ada.lovelace ' })).toEqual({
      username: 'ada.lovelace',
    });
  });

  it.each([
    ['no params', {}],
    ['a different notice value', { notice: 'welcome', username: 'ada' }],
    ['a missing username', { notice: REGISTERED_NOTICE }],
    ['an array username (repeated query param)', { notice: REGISTERED_NOTICE, username: ['ada', 'bob'] }],
    ['an array notice', { notice: [REGISTERED_NOTICE], username: 'ada' }],
    ['a too-short username', { notice: REGISTERED_NOTICE, username: 'ab' }],
    ['a too-long username', { notice: REGISTERED_NOTICE, username: 'x'.repeat(31) }],
    ['a whitespace-only username', { notice: REGISTERED_NOTICE, username: '    ' }],
  ])('rejects %s', (_label, params) => {
    expect(parseRegistrationNotice(params)).toBeNull();
  });
});
