import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import classNames from 'classnames';

import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import { postReview } from '../../../util/api';
import { stripLinks, containsLink } from '../../../util/links';

import { NamedLink, PrimaryButton } from '../../../components';

import css from './ReviewsSection.module.css';

const MAX_TEXT_LENGTH = 1000;

// Has the current user contacted this seller (any conversation)? Client-side only.
const fetchHasContactedSeller = sellerId => (dispatch, getState, sdk) =>
  sdk.transactions
    .query({ only: 'order', include: ['provider'], perPage: 100 })
    .then(res =>
      (res.data.data || []).some(tx => tx.relationships?.provider?.data?.id?.uuid === sellerId)
    )
    .catch(() => false);

/**
 * Star rating display, e.g. ★★★★☆
 */
export const Stars = ({ rating, className }) => {
  const rounded = Math.round(rating || 0);
  return (
    <span className={classNames(css.stars, className)} aria-hidden="true">
      {'★★★★★'.slice(0, rounded)}
      <span className={css.starsEmpty}>{'★★★★★'.slice(rounded)}</span>
    </span>
  );
};

/**
 * Average rating summary, e.g. "★ 4.8 (12 reviews)", linking to the reviews section.
 */
export const RatingSummary = ({ average, count }) =>
  count > 0 ? (
    <a className={css.summary} href="#reviews">
      <span className={css.summaryStar} aria-hidden="true">
        ★
      </span>
      <span className={css.summaryAverage}>{Number(average).toFixed(1)}</span>
      <span className={css.summaryCount}>
        <FormattedMessage id="ReviewsSection.count" values={{ count }} />
      </span>
    </a>
  ) : null;

const StarPicker = ({ value, onChange, intl }) => (
  <div
    className={css.starPicker}
    role="radiogroup"
    aria-label={intl.formatMessage({ id: 'ReviewsSection.ratingLabel' })}
  >
    {[1, 2, 3, 4, 5].map(n => (
      <button
        key={n}
        type="button"
        role="radio"
        aria-checked={value === n}
        aria-label={intl.formatMessage({ id: 'ReviewsSection.starLabel' }, { count: n })}
        className={classNames(css.starButton, { [css.starButtonOn]: n <= value })}
        onClick={() => onChange(n)}
      >
        ★
      </button>
    ))}
  </div>
);

/**
 * Reviews on a seller's business page: average, list of reviews and a form for buyers who
 * have contacted the seller.
 *
 * @component
 * @param {Object} props
 * @param {Object} props.listing business page listing (reviews in public metadata)
 * @param {boolean} props.isOwnListing
 * @param {Function} props.onContactUser opens the contact modal
 * @param {Function?} props.onRatingChange called with { ratingAverage, ratingCount } after a review
 * @returns {JSX.Element}
 */
const ReviewsSection = props => {
  const { listing, isOwnListing, onContactUser, onRatingChange } = props;
  const intl = useIntl();
  const dispatch = useDispatch();
  const currentUser = useSelector(state => state.user?.currentUser);

  const metadata = listing.attributes.metadata || {};
  const [reviews, setReviews] = useState(Array.isArray(metadata.reviews) ? metadata.reviews : []);
  const [canReview, setCanReview] = useState(null);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [state, setState] = useState({ inProgress: false, error: null, done: false });

  const sellerId = listing.author?.id?.uuid;
  const ownReview = currentUser && reviews.find(r => r.authorId === currentUser.id.uuid);

  useEffect(() => {
    if (currentUser && !isOwnListing && sellerId) {
      dispatch(fetchHasContactedSeller(sellerId)).then(setCanReview);
    }
  }, [currentUser?.id?.uuid, sellerId]);

  useEffect(() => {
    if (ownReview) {
      setRating(ownReview.rating);
      setText(ownReview.text || '');
    }
  }, [ownReview?.createdAt]);

  const hasLink = containsLink(text);
  const submit = e => {
    e.preventDefault();
    if (!rating || hasLink) {
      return;
    }
    setState({ inProgress: true, error: null, done: false });
    postReview({ businessPageId: listing.id.uuid, rating, text })
      .then(result => {
        const next = [result.review, ...reviews.filter(r => r.authorId !== result.review.authorId)];
        setReviews(next);
        onRatingChange?.({ ratingAverage: result.ratingAverage, ratingCount: result.ratingCount });
        setState({ inProgress: false, error: null, done: true });
      })
      .catch(err =>
        setState({
          inProgress: false,
          error: err?.error || intl.formatMessage({ id: 'ReviewsSection.error' }),
          done: false,
        })
      );
  };

  const form =
    !currentUser || isOwnListing ? null : canReview ? (
      <form className={css.form} onSubmit={submit}>
        <h3 className={css.formTitle}>
          <FormattedMessage
            id={ownReview ? 'ReviewsSection.editYourReview' : 'ReviewsSection.writeReview'}
          />
        </h3>
        <StarPicker value={rating} onChange={setRating} intl={intl} />
        <label className={css.textLabel} htmlFor="review-text">
          <FormattedMessage id="ReviewsSection.textLabel" />
        </label>
        <textarea
          id="review-text"
          className={css.textarea}
          rows={4}
          maxLength={MAX_TEXT_LENGTH}
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={intl.formatMessage({ id: 'ReviewsSection.textPlaceholder' })}
        />
        {hasLink ? (
          <p className={css.error}>
            <FormattedMessage id="ReviewsSection.noLinks" />
          </p>
        ) : null}
        {state.error ? <p className={css.error}>{state.error}</p> : null}
        {state.done ? (
          <p className={css.success}>
            <FormattedMessage id="ReviewsSection.thanks" />
          </p>
        ) : null}
        <PrimaryButton
          className={css.submit}
          type="submit"
          inProgress={state.inProgress}
          disabled={!rating || hasLink}
        >
          <FormattedMessage id="ReviewsSection.submit" />
        </PrimaryButton>
      </form>
    ) : canReview === false ? (
      <p className={css.note}>
        <FormattedMessage id="ReviewsSection.contactFirst" />{' '}
        <button type="button" className={css.linkButton} onClick={onContactUser}>
          <FormattedMessage id="ReviewsSection.contactSeller" />
        </button>
      </p>
    ) : null;

  return (
    <section className={css.root} id="reviews">
      <h2 className={css.title}>
        <FormattedMessage id="ReviewsSection.title" values={{ count: reviews.length }} />
      </h2>

      {!currentUser && !isOwnListing ? (
        <p className={css.note}>
          <NamedLink name="LoginPage">
            <FormattedMessage id="ReviewsSection.logInToReview" />
          </NamedLink>
        </p>
      ) : null}

      {reviews.length === 0 ? (
        <p className={css.empty}>
          <FormattedMessage id="ReviewsSection.noReviews" />
        </p>
      ) : (
        <ul className={css.list}>
          {reviews.map(r => (
            <li key={`${r.authorId}-${r.createdAt}`} className={css.review}>
              <div className={css.reviewHeader}>
                <Stars rating={r.rating} />
                <span className={css.reviewAuthor}>{r.authorName}</span>
                <span className={css.reviewDate}>
                  {r.createdAt
                    ? intl.formatDate(new Date(r.createdAt), {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : null}
                </span>
              </div>
              {r.text ? <p className={css.reviewText}>{stripLinks(r.text)}</p> : null}
            </li>
          ))}
        </ul>
      )}

      {form}
    </section>
  );
};

export default ReviewsSection;
