/**
 * @file Unit tests for the hook that binds a store to React.
 */

import { beforeEach, describe, expect, expectTypeOf, test, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';

// Outside a React render: what the hook of Zustand reads in one
const useStore = vi.hoisted(() =>
  vi.fn((store: { getState: () => unknown }, selector: (state: unknown) => unknown = (state) => state) =>
    selector(store.getState()),
  ),
);
vi.mock('zustand', () => ({ useStore }));

import * as pulsarReact from '../index';

describe('createBoundedUseStore', () => {
  const store = createStore(() => ({ pending: 2, name: 'pulsar' }));
  const useBoundedStore = pulsarReact.createBoundedUseStore(store);

  beforeEach(() => {
    useStore.mockClear();
  });

  test('subscribes to a slice of its store by a selector, and to the whole state without one', () => {
    const selectPending = (state: { pending: number }) => state.pending;

    expect(useBoundedStore(selectPending)).toBe(2);
    expect(useStore).toHaveBeenLastCalledWith(store, selectPending);

    expect(useBoundedStore()).toBe(store.getState());
    expect(useStore).toHaveBeenLastCalledWith(store, undefined);
  });

  test('is typed by the state of its store', () => {
    expectTypeOf(useBoundedStore).toBeCallableWith((state) => state.name.length);
    expectTypeOf<pulsarReact.ExtractState<typeof store>>().toEqualTypeOf<{ pending: number; name: string }>();
  });
});
