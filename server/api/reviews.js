/**
 * Buyer reviews for sellers' business pages.
 *
 * POST /api/reviews  { businessPageId, rating (1-5), text }
 *
 * - The reviewer must be logged in and must have contacted the seller (have a conversation /
 *   transaction with them) – this keeps reviews real.
 * - Sellers can't review themselves. One review per buyer per shop (a new one replaces the old).
 * - Reviews are stored in the business page listing's public metadata (only the operator can
 *   write metadata, so this uses the Integration API with the marketplace's own credentials):
 *     metadata.reviews: [{ authorId, authorName, rating, text, createdAt }]
 *     metadata.ratingAverage, metadata.ratingCount
 *
 * Needs SHARETRIBE_INTEGRATION_CLIENT_ID and SHARETRIBE_INTEGRATION_CLIENT_SECRET in .env
 * (Console > Advanced > Applications > Add new: Integration API).
 */
const { getSdk, handleError, createCookieTokenStore } = require('../api-util/sdk');

const INTEG_BASE_URL =
  process.env.SHARETRIBE_INTEGRATION_BASE_URL || 'https://flex-integ-api.sharetribe.com';
const INTEG_CLIENT_ID = process.env.SHARETRIBE_INTEGRATION_CLIENT_ID;
const INTEG_CLIENT_SECRET = process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET;

const BUSINESS_PAGE_LISTING_TYPE = 'business-page';
const MAX_TEXT_LENGTH = 1000;
const MAX_REVIEWS_STORED = 300;

// Same link rule as in the web app: no links in free text
const LINK_PATTERN = /(https?:\/\/[^\s]+|www\.[^\s]+|\byoutu\.?be[^\s]*|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|io|co|us|me|tv|be|ly|info|biz|app|site|shop|store|link|page)\b(\/[^\s]*)?)/gi;

const badRequest = (res, message, status = 400) =>
  res
    .status(status)
    .json({ error: message })
    .end();

// Integration API: client credentials token (cached until shortly before it expires)
let cachedToken = null;
const integrationToken = () => {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60 * 1000) {
    return Promise.resolve(cachedToken.value);
  }
  const body = new URLSearchParams({
    client_id: INTEG_CLIENT_ID,
    client_secret: INTEG_CLIENT_SECRET,
    grant_type: 'client_credentials',
    scope: 'integ',
  });
  return fetch(`${INTEG_BASE_URL}/v1/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(`Integration API auth ${r.status}`))))
    .then(json => {
      cachedToken = {
        value: json.access_token,
        expiresAt: Date.now() + (json.expires_in || 3600) * 1000,
      };
      return cachedToken.value;
    });
};

const integrationRequest = (method, path, payload) =>
  integrationToken().then(token =>
    fetch(`${INTEG_BASE_URL}/v1/integration_api${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: payload ? JSON.stringify(payload) : undefined,
    }).then(r =>
      r.ok ? r.json() : Promise.reject(new Error(`Integration API ${path} ${r.status}`))
    )
  );

module.exports = (req, res) => {
  if (!INTEG_CLIENT_ID || !INTEG_CLIENT_SECRET) {
    return badRequest(res, 'Reviews are not set up yet (missing Integration API keys).', 503);
  }

  const { businessPageId, rating, text = '' } = req.body || {};
  const stars = Number.parseInt(rating, 10);
  const cleanText = `${text}`.trim().slice(0, MAX_TEXT_LENGTH);

  if (!businessPageId || !(stars >= 1 && stars <= 5)) {
    return badRequest(res, 'Please choose 1–5 stars.');
  }
  LINK_PATTERN.lastIndex = 0;
  if (LINK_PATTERN.test(cleanText)) {
    return badRequest(res, "Links aren't allowed in reviews.");
  }

  const tokenStore = createCookieTokenStore(req, res);
  const sdk = getSdk(req, res, tokenStore);

  let reviewer;
  let sellerId;

  return sdk.currentUser
    .show()
    .then(userRes => {
      reviewer = userRes.data.data;
      return sdk.listings.show({ id: businessPageId, include: ['author'] });
    })
    .then(listingRes => {
      const listing = listingRes.data.data;
      if (listing?.attributes?.publicData?.listingType !== BUSINESS_PAGE_LISTING_TYPE) {
        throw Object.assign(new Error('Not a business page'), { status: 400 });
      }
      sellerId = listing.relationships?.author?.data?.id?.uuid;
      if (!sellerId || sellerId === reviewer.id.uuid) {
        throw Object.assign(new Error("You can't review your own shop."), { status: 403 });
      }
      // The buyer must have contacted this seller
      return sdk.transactions.query({ only: 'order', include: ['provider'], perPage: 100 });
    })
    .then(txRes => {
      const contacted = (txRes.data.data || []).some(
        tx => tx.relationships?.provider?.data?.id?.uuid === sellerId
      );
      if (!contacted) {
        throw Object.assign(new Error('Contact the seller first, then you can leave a review.'), {
          status: 403,
        });
      }
      return integrationRequest('GET', `/listings/show?id=${encodeURIComponent(businessPageId)}`);
    })
    .then(integRes => {
      const metadata = integRes?.data?.attributes?.metadata || {};
      const existing = Array.isArray(metadata.reviews) ? metadata.reviews : [];
      const review = {
        authorId: reviewer.id.uuid,
        authorName: reviewer.attributes?.profile?.displayName || 'Buyer',
        rating: stars,
        text: cleanText,
        createdAt: new Date().toISOString(),
      };
      const reviews = [review, ...existing.filter(r => r.authorId !== review.authorId)].slice(
        0,
        MAX_REVIEWS_STORED
      );
      const ratingCount = reviews.length;
      const ratingAverage =
        Math.round((reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / ratingCount) * 10) / 10;

      return integrationRequest('POST', '/listings/update', {
        id: businessPageId,
        metadata: { reviews, ratingAverage, ratingCount },
      }).then(() => ({ review, ratingAverage, ratingCount }));
    })
    .then(result => {
      res
        .status(200)
        .json(result)
        .end();
    })
    .catch(e => {
      if (e.status && !e.data) {
        return badRequest(res, e.message, e.status);
      }
      return handleError(res, e);
    });
};
