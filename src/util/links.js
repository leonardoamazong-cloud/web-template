/**
 * Links in free text (photo captions, business page texts, descriptions) are not allowed:
 * websites and videos have their own plan-based fields (Plus: website, Pro: YouTube video).
 */

// http(s)://..., www...., youtube/youtu.be, and bare domains such as example.com/page
const LINK_PATTERN =
  /(https?:\/\/[^\s]+|www\.[^\s]+|\byoutu\.?be[^\s]*|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|io|co|us|me|tv|be|ly|info|biz|app|site|shop|store|link|page)\b(\/[^\s]*)?)/gi;

export const LINK_PLACEHOLDER = '[link]';

/**
 * @param {string} text
 * @returns {boolean} true if the text contains something that looks like a link
 */
export const containsLink = text => {
  if (typeof text !== 'string' || !text) {
    return false;
  }
  LINK_PATTERN.lastIndex = 0;
  return LINK_PATTERN.test(text);
};

/**
 * Replace links in the text with a placeholder (used when showing seller-written texts).
 *
 * @param {string} text
 * @returns {string}
 */
export const stripLinks = text =>
  typeof text === 'string' ? text.replace(LINK_PATTERN, LINK_PLACEHOLDER) : text;

/**
 * Final Form validator: no links allowed.
 *
 * @param {string} message error message
 * @returns {Function} validator
 */
export const noLinks = message => value => (containsLink(value) ? message : undefined);
