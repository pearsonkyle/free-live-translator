import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';
import { INITIAL_SYNC, useSyncState } from '../src/offline/syncState';

// Pages load lazily; on a slow machine the first one can take over a second.
configure({ asyncUtilTimeout: 3000 });

afterEach(() => {
  cleanup();
  useSyncState.setState(INITIAL_SYNC, true);
});
