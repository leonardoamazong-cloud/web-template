/**
 * Seller subscription plans. Each plan includes everything in the plans below it.
 *
 * A seller's plan is stored in the user's public metadata (profile.metadata.plan), which only
 * the marketplace operator can change: in Console (Users > user > Metadata) or, later,
 * automatically from the payment provider. Sellers without a plan are on the free plan.
 *
 * NOTE: the limits are enforced in this web app. Prices are shown on the plans page.
 */

export const PLAN_FREE = 'free';
export const PLAN_PLUS = 'plus';
export const PLAN_PRO = 'pro';

// Business page listing fields that depend on the plan
export const WEBSITE_FIELD_KEY = 'website';
export const VIDEO_FIELD_KEY = 'youtubeVideo';
export const SOCIAL_FIELD_KEYS = ['facebook', 'instagram', 'tiktok', 'youtube'];

// Fields that may contain links (all others are checked for links and links are hidden)
export const LINK_FIELD_KEYS = [WEBSITE_FIELD_KEY, VIDEO_FIELD_KEY, ...SOCIAL_FIELD_KEYS];

export const PLANS = {
  [PLAN_FREE]: {
    id: PLAN_FREE,
    name: 'Free',
    price: '$0',
    maxPhotos: 5,
    website: false,
    socialLinks: false,
    video: false,
    featured: false,
  },
  [PLAN_PLUS]: {
    id: PLAN_PLUS,
    name: 'Plus',
    price: '$4.99',
    maxPhotos: 10,
    website: true,
    socialLinks: true,
    video: true,
    featured: false,
  },
  [PLAN_PRO]: {
    id: PLAN_PRO,
    name: 'Pro',
    price: '$14.99',
    maxPhotos: 15,
    website: true,
    socialLinks: true,
    video: true,
    featured: true,
  },
};

export const PLAN_ORDER = [PLAN_FREE, PLAN_PLUS, PLAN_PRO];

/**
 * @param {Object} user user or currentUser entity
 * @returns {Object} the user's plan config (free plan by default)
 */
export const getUserPlan = user => {
  const planId = user?.attributes?.profile?.metadata?.plan;
  return PLANS[planId] || PLANS[PLAN_FREE];
};

/**
 * Plan-limited listing fields are hidden from sellers whose plan doesn't include them.
 *
 * @param {Object} fieldConfig listing field config
 * @param {Object} plan plan config
 * @returns {boolean}
 */
export const isFieldAllowedForPlan = (fieldConfig, plan) => {
  if (fieldConfig?.key === WEBSITE_FIELD_KEY) {
    return plan.website;
  }
  if (fieldConfig?.key === VIDEO_FIELD_KEY) {
    return plan.video;
  }
  if (SOCIAL_FIELD_KEYS.includes(fieldConfig?.key)) {
    return plan.socialLinks;
  }
  return true;
};

/**
 * Sort helper: Pro sellers first, then Plus, then Free. Order within a plan is kept.
 *
 * @param {Array<Object>} listings listings with author
 * @returns {Array<Object>} new array
 */
export const featuredFirst = listings => {
  const rank = listing => PLAN_ORDER.indexOf(getUserPlan(listing.author).id);
  return listings
    .map((listing, index) => ({ listing, index }))
    .sort((a, b) => rank(b.listing) - rank(a.listing) || a.index - b.index)
    .map(({ listing }) => listing);
};
