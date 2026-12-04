/** One sort key: a value to compare (numbers numerically, everything else as text) and a direction. */
export type SortKey = { value: string | number | boolean | null | undefined; desc?: boolean };

const compareValues = (a: SortKey['value'], b: SortKey['value']): number => {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  // Code-point order, which is how the studio's Postgres (macOS libc en_US.UTF-8) sorts these keys.
  const left = String(a);
  const right = String(b);
  return left < right ? -1 : left > right ? 1 : 0;
};

/**
 * Comparator over several keys, like SQL `ORDER BY a, b DESC, c`. Nulls sort last (Postgres default
 * for ascending order).
 */
export const compareByKeys = <T>(keys: (row: T) => SortKey[]) => (left: T, right: T): number => {
  const leftKeys = keys(left);
  const rightKeys = keys(right);
  for (let index = 0; index < leftKeys.length; index += 1) {
    const result = compareValues(leftKeys[index]?.value, rightKeys[index]?.value);
    if (result !== 0) return leftKeys[index]?.desc ? -result : result;
  }
  return 0;
};
