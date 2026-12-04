/**
 * Buyer's home area ("My area"): saved in the current user's private data
 * (privateData.homeArea = { address, bounds: { ne: {lat,lng}, sw: {lat,lng} } }).
 * The site opens the map there.
 */

export const HOME_AREA_KEY = 'homeArea';

/**
 * @param {Object} currentUser
 * @returns {Object|null} { address, bounds }
 */
export const getHomeArea = currentUser => {
  const area = currentUser?.attributes?.profile?.privateData?.[HOME_AREA_KEY];
  const { ne, sw } = area?.bounds || {};
  return area?.address && ne && sw ? area : null;
};

/**
 * Search page query string for the home area, e.g. "?address=...&bounds=ne.lat,ne.lng,sw.lat,sw.lng"
 *
 * @param {Object} area { address, bounds }
 * @returns {string}
 */
export const homeAreaSearch = area => {
  const { ne, sw } = area.bounds;
  const params = new URLSearchParams({
    address: area.address,
    bounds: [ne.lat, ne.lng, sw.lat, sw.lng].join(','),
  });
  return `?${params.toString()}`;
};

/**
 * Convert a selected place (location autocomplete) to a storable home area.
 *
 * @param {Object} selectedPlace { address, bounds: LatLngBounds }
 * @returns {Object|null}
 */
export const toHomeArea = selectedPlace => {
  const { address, bounds } = selectedPlace || {};
  if (!address || !bounds?.ne || !bounds?.sw) {
    return null;
  }
  return {
    address,
    bounds: {
      ne: { lat: bounds.ne.lat, lng: bounds.ne.lng },
      sw: { lat: bounds.sw.lat, lng: bounds.sw.lng },
    },
  };
};
