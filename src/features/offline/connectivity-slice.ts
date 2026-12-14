import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { RootState } from '@/store';

/**
 * Device connectivity (T30).
 *
 * - `true`: online (network connected **and** internet reachable).
 * - `false`: offline (either signal explicitly negative).
 * - `null`: not known yet (before NetInfo's first report, or while reachability is undetermined).
 *   Consumers must not treat `null` as offline (e.g. no offline banner).
 */
export type ConnectivityState = {
  isOnline: boolean | null;
};

const initialState: ConnectivityState = { isOnline: null };

/** The two NetInfo fields Orbitly uses; NetInfo's full state object never enters Redux. */
export type ConnectivitySignals = {
  isConnected: boolean | null;
  isInternetReachable: boolean | null | undefined;
};

/**
 * Maps NetInfo's signals to `isOnline`. Either explicit negative → offline; both explicitly positive
 * → online; anything incomplete → unknown. A connected network (e.g. Wi-Fi without internet) is not
 * assumed to reach the internet.
 */
export function toIsOnline({ isConnected, isInternetReachable }: ConnectivitySignals): boolean | null {
  if (isConnected === false || isInternetReachable === false) {
    return false;
  }
  if (isConnected === true && isInternetReachable === true) {
    return true;
  }
  return null;
}

const connectivitySlice = createSlice({
  name: 'connectivity',
  initialState,
  reducers: {
    connectivityChanged(state, action: PayloadAction<boolean | null>) {
      state.isOnline = action.payload;
    },
  },
});

export const { connectivityChanged } = connectivitySlice.actions;
export const connectivityReducer = connectivitySlice.reducer;

export const selectIsOnline = (state: RootState): boolean | null => state.connectivity.isOnline;
