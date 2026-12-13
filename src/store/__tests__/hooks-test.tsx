import { createAction } from '@reduxjs/toolkit';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { Provider } from 'react-redux';

import { setupStore } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

const testAction = createAction('test/ping');

function StoreProbe() {
  // Typed selector: `state.api` is known to TypeScript without casts.
  const queryCount = useAppSelector((state) => Object.keys(state.api.queries).length);
  const dispatch = useAppDispatch();

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Dispatch" onPress={() => dispatch(testAction())}>
      <Text>{`Queries: ${queryCount}`}</Text>
    </Pressable>
  );
}

describe('typed store hooks', () => {
  it('read from and dispatch to the store supplied by <Provider>', async () => {
    const store = setupStore();
    const dispatchSpy = jest.spyOn(store, 'dispatch');

    await render(
      <Provider store={store}>
        <StoreProbe />
      </Provider>
    );

    expect(screen.getByText('Queries: 0')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Dispatch' }));
    expect(dispatchSpy).toHaveBeenCalledWith(testAction());
  });
});
