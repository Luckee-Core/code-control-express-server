/**
 * Name slug the customer and project stages compare names with (own copy for this flow):
 * "Expo Inventory" / "expo-inventory" / "Expo's Inventory" → "expo-inventory" / "expos-inventory". Pure.
 */
export const toCodebaseNameSlug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * True when two names are the same once case, punctuation and spacing are ignored ("Women Heart" =
 * "WomenHeart" = "women-heart"); false when either is empty. Pure.
 */
export const isSameCodebaseName = (a: string, b: string): boolean => {
  const left = toCodebaseNameSlug(a).replace(/-/g, '');
  return left.length > 0 && left === toCodebaseNameSlug(b).replace(/-/g, '');
};
