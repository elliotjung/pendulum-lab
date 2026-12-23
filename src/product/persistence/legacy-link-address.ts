import { NUMERIC_CONTROL_IDS } from '../../app/deepLinkControlIds';

export const LEGACY_LINK_QUERY_KEYS = new Set<string>([
  ...NUMERIC_CONTROL_IDS,
  'w1',
  'w2',
  'sysType',
  'system',
  'method',
  'tab',
  'goal',
  'lang',
  'audience',
  'preset',
  'experiment',
  'experimentSchema',
  'workflowStep',
  'trajectoryStage',
  'angleUnit',
  'perturbationVar',
  'perturbationPattern',
  'perturbationSeed',
  'epsilon',
  'deltaTheta',
  'ensembleCount'
]);

/** Route old bookmarks to a preview while retaining their original URL in history. */
export function legacyLinkAtEntry(
  location: Pick<Location, 'hash' | 'search' | 'href' | 'protocol'>
): string | undefined {
  const { hash, search } = location;
  if (hash.startsWith('#/')) return undefined;
  const hasLegacyHash = hash.startsWith('#experiment=') || hash.startsWith('#expansion=');
  const hasLegacyQuery = Array.from(new URLSearchParams(search).keys()).some(
    (key) => key !== 'lang' && key !== 'audience' && LEGACY_LINK_QUERY_KEYS.has(key)
  );
  if (hasLegacyHash || hasLegacyQuery) return location.protocol === 'file:' ? search + hash : location.href;
  return undefined;
}
