import type { SerializedError } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { AppErrorMessages, toAppError, type AppErrorKind } from '@/services/api/app-error';

const SECRET_BODY = '{"accessToken":"eyJhbGciOi.secret-token.sig","password":"emilyspass"}';
const SECRET_MARKERS = ['eyJhbGciOi', 'secret-token', 'emilyspass', 'dummyjson.com', 'Bearer', 'at Object', 'TypeError'];

function expectSafe(result: { kind: AppErrorKind; message: string }, kind: AppErrorKind) {
  expect(result).toEqual({ kind, message: AppErrorMessages[kind] });
  SECRET_MARKERS.forEach((marker) => expect(result.message).not.toContain(marker));
}

describe('toAppError — FetchBaseQueryError', () => {
  it('maps FETCH_ERROR to network, without the raw error text', () => {
    const error: FetchBaseQueryError = {
      status: 'FETCH_ERROR',
      error: 'TypeError: Network request failed (https://dummyjson.com/auth/me, Bearer eyJhbGciOi.secret-token.sig)',
    };
    expectSafe(toAppError(error), 'network');
  });

  it('maps TIMEOUT_ERROR to timeout', () => {
    expectSafe(toAppError({ status: 'TIMEOUT_ERROR', error: 'TimeoutError: signal timed out' }), 'timeout');
  });

  it('maps PARSING_ERROR to invalid-response, never exposing the raw response text', () => {
    const error: FetchBaseQueryError = {
      status: 'PARSING_ERROR',
      originalStatus: 200,
      data: `<html>${SECRET_BODY}</html>`,
      error: 'SyntaxError: Unexpected token < in JSON at position 0',
    };
    expectSafe(toAppError(error), 'invalid-response');
  });

  it('maps CUSTOM_ERROR to unknown without reusing its text', () => {
    expectSafe(toAppError({ status: 'CUSTOM_ERROR', error: SECRET_BODY, data: SECRET_BODY }), 'unknown');
  });

  it.each<[number, AppErrorKind]>([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [410, 'not-found'],
    [408, 'timeout'],
    [429, 'rate-limited'],
    [400, 'client'],
    [409, 'client'],
    [422, 'client'],
    [500, 'server'],
    [502, 'server'],
    [503, 'server'],
    [504, 'server'],
    [599, 'server'],
    [302, 'unknown'],
    [0, 'unknown'],
    [600, 'unknown'],
  ])('maps HTTP %i to %s, ignoring the response body', (status, kind) => {
    expectSafe(toAppError({ status, data: { message: SECRET_BODY, token: 'eyJhbGciOi.secret-token.sig' } }), kind);
  });
});

describe('toAppError — SerializedError', () => {
  it('does not expose the message, stack or code of a serialized error', () => {
    const error: SerializedError = {
      name: 'SecureStorageError',
      message: 'Secure storage get failed for key "orbitly.session". eyJhbGciOi.secret-token.sig',
      stack: 'TypeError: x\n    at Object.<anonymous> (src/features/auth/session-storage.ts:12:3)',
      code: 'ERR_KEYCHAIN',
    };
    const result = toAppError(error);
    expectSafe(result, 'unknown');
    expect(result.message).not.toContain('orbitly.session');
  });

  it.each<[string, SerializedError]>([
    ['an empty object', {}],
    ['only a message', { message: 'boom' }],
    ['only a stack', { stack: 'at foo (bar.ts:1:1)' }],
    ['only a code', { code: 'E42' }],
  ])('handles a serialized error with missing fields: %s', (_name, error) => {
    expectSafe(toAppError(error), 'unknown');
  });

  it('recognises a serialized TimeoutError by its name', () => {
    expectSafe(toAppError({ name: 'TimeoutError', message: 'signal timed out' }), 'timeout');
  });
});

describe('toAppError — unexpected values', () => {
  it.each<[string, unknown]>([
    ['undefined', undefined],
    ['null', null],
    ['a string', 'Network request failed'],
    ['a number', 500],
    ['an unknown status string', { status: 'SOMETHING_NEW', error: SECRET_BODY }],
    ['a status of the wrong type', { status: { code: 500 } }],
  ])('maps %s to unknown', (_name, value) => {
    expectSafe(toAppError(value as FetchBaseQueryError), 'unknown');
  });

  it('every kind has a non-empty, distinct message', () => {
    const messages = Object.values(AppErrorMessages);
    messages.forEach((message) => expect(message.length).toBeGreaterThan(0));
    expect(new Set(messages).size).toBe(messages.length);
  });
});
