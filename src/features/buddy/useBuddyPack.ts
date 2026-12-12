import { packStatus } from '../../content/packs';
import { useContent } from '../words/useContent';

/** Whether the 3D buddy's head is downloaded: 'absent' when this build has no buddy pack. */
export type BuddyPackState = 'checking' | 'ready' | 'missing' | 'absent';

export function useBuddyPack(): BuddyPackState {
  const loaded = useContent(async (store) => {
    const manifest = await store.manifest();
    if (!manifest.packs.buddy) {
      return 'absent' as const;
    }
    const status = await packStatus(manifest, 'buddy', store.environment);
    return status.ready ? ('ready' as const) : ('missing' as const);
  }, 'buddy-pack');
  return loaded.status === 'ready'
    ? loaded.value
    : loaded.status === 'loading'
      ? 'checking'
      : 'absent';
}
