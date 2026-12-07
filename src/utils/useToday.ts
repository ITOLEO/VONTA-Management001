import { useSyncExternalStore } from 'react';

const noop = () => () => {};

function getLocalToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Hydration-safe hook returning the viewer's local start-of-day Date. */
export function useToday(): Date | undefined {
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false
  );
  if (!hydrated) return undefined;
  return getLocalToday();
}
