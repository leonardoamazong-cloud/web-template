import { types as sdkTypes } from '../../../util/sdkLoader';

const { LatLng } = sdkTypes;

/**
 * hasParentWithClassName searches class name from parent elements of given target
 * @param {Node} target - element whose parent might contain given class.
 * @param {String} className - class name string to be found
 */
export const hasParentWithClassName = (target, className) => {
  return [...document.querySelectorAll(`.${className}`)].some(
    el => el !== target && el.contains(target)
  );
};

/**
 * Listings array grouped by geolocation
 * @param {Array} mapListings - listings to be grouped on map
 * @return {Object} - Object where coordinate pair is the key to different listings
 */
export const groupedByCoordinates = mapListings => {
  return mapListings.reduce((acc, l) => {
    const g = l.attributes.geolocation;
    const key = `${g.lat}-${g.lng}`;
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(l);
    return acc;
  }, {});
};

/**
 * Listings (in location based object literal) is mapped to array
 * @param {Object} mapListings - listings to be grouped on map
 * @return {Array} - An array where items are arrays of listings
 *   (They are arrays containing all the listings in that location)
 */
export const reducedToArray = mapListings => {
  return Object.values(mapListings).reduce((acc, listing) => acc.concat([listing]), []);
};

// Distance (in degrees, ~150 m) used to spread products that share the same location
const SPREAD_RADIUS = 0.0015;

/**
 * Products of one seller usually share the seller's location. Instead of one grouped marker,
 * place them in a small circle around that point so every product gets its own marker.
 *
 * @param {Array} listings listings with geolocation
 * @return {Array} listings (copies with adjusted geolocation where needed)
 */
export const spreadOverlappingListings = listings => {
  const groups = groupedByCoordinates(listings);
  return Object.values(groups).reduce((acc, group) => {
    if (group.length === 1) {
      return acc.concat(group);
    }
    const spread = group.map((l, i) => {
      const g = l.attributes.geolocation;
      const angle = (2 * Math.PI * i) / group.length;
      const lat = g.lat + SPREAD_RADIUS * Math.sin(angle);
      // Longitude degrees are shorter away from the equator
      const lng = g.lng + (SPREAD_RADIUS * Math.cos(angle)) / Math.cos((g.lat * Math.PI) / 180);
      return { ...l, attributes: { ...l.attributes, geolocation: new LatLng(lat, lng) } };
    });
    return acc.concat(spread);
  }, []);
};
