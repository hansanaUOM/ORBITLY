import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

/**
 * The single RTK Query API for Orbitly. Feature modules add their endpoints with
 * `baseApi.injectEndpoints(...)` (code-splitting pattern); nothing is defined here yet.
 *
 * Base URL decision (T08): Orbitly talks to several hosts (DummyJSON, Spaceflight News, NASA APOD),
 * so the base query has no `baseUrl` and every endpoint must pass an **absolute https URL** built
 * from the central config (T18). RTK Query uses absolute URLs unchanged. Relative URLs have no
 * meaning in React Native (there is no page origin), so they must never be used. A future Orbitly
 * backend can replace these URLs per feature without changing screens or this file.
 *
 * Timeouts and error mapping are added in T19.
 */
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery(),
  endpoints: () => ({}),
});
