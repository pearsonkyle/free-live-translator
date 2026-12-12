import { useEffect, useState } from 'react';

type Convert = (text: string) => string;

/**
 * Simplified → Hong Kong characters for heard text, when the learner reads
 * traditional characters. The conversion tables load on first use; until then
 * (and when off) this is null and lines show as heard.
 */
export function useHongKong(enabled: boolean): Convert | null {
  const [convert, setConvert] = useState<Convert | null>(null);
  useEffect(() => {
    if (!enabled || convert) {
      return;
    }
    let live = true;
    void import('../../mt/hant').then(({ toHongKong }) => {
      if (live) {
        setConvert(() => toHongKong);
      }
    });
    return () => {
      live = false;
    };
  }, [enabled, convert]);
  return enabled ? convert : null;
}
