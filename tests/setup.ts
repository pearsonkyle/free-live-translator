import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { INITIAL_SYNC, useSyncState } from '../src/offline/syncState';

afterEach(() => {
  cleanup();
  useSyncState.setState(INITIAL_SYNC, true);
});
