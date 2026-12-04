/**
 * Buyers' saved shops and products ("favorites"). Stored in the current user's private data
 * (privateData.favorites: array of listing uuids), which only the user can see.
 */

export const FAVORITES_KEY = 'favorites';

/**
 * @param {Object} currentUser
 * @returns {Array<string>} saved listing uuids
 */
export const getFavoriteIds = currentUser => {
  const ids = currentUser?.attributes?.profile?.privateData?.[FAVORITES_KEY];
  return Array.isArray(ids) ? ids : [];
};

/**
 * Thunk: add or remove a listing from the current user's favorites, then refresh currentUser.
 *
 * @param {Object} currentUser
 * @param {string} listingId listing uuid
 * @param {Function} refreshCurrentUser thunk creator that re-fetches currentUser
 * @returns {Function} thunk
 */
export const toggleFavorite = (currentUser, listingId, refreshCurrentUser) => (
  dispatch,
  getState,
  sdk
) => {
  const current = getFavoriteIds(currentUser);
  const next = current.includes(listingId)
    ? current.filter(id => id !== listingId)
    : [listingId, ...current];
  return sdk.currentUser
    .updateProfile({ privateData: { [FAVORITES_KEY]: next } })
    .then(() => dispatch(refreshCurrentUser({ enforce: true })));
};
