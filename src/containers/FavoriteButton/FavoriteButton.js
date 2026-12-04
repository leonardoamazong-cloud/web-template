import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory } from 'react-router-dom';
import classNames from 'classnames';

import { useIntl } from '../../util/reactIntl';
import { useRouteConfiguration } from '../../context/routeConfigurationContext';
import { pathByRouteName } from '../../util/routes';
import { getFavoriteIds, toggleFavorite } from '../../util/favorites';
import { fetchCurrentUser } from '../../ducks/user.duck';

import css from './FavoriteButton.module.css';

/**
 * Heart button to save a shop or product. Logged-out visitors are sent to the login page.
 * Safe to place inside a link: the click doesn't follow the link.
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to component's own css.root
 * @param {string} props.listingId listing uuid
 * @param {boolean?} props.withLabel show "Save"/"Saved" text next to the heart
 * @returns {JSX.Element}
 */
const FavoriteButton = props => {
  const { className, listingId, withLabel = false } = props;
  const intl = useIntl();
  const dispatch = useDispatch();
  const history = useHistory();
  const routeConfiguration = useRouteConfiguration();
  const currentUser = useSelector(state => state.user?.currentUser);
  const [inProgress, setInProgress] = useState(false);

  const isSaved = getFavoriteIds(currentUser).includes(listingId);
  const label = intl.formatMessage({
    id: isSaved ? 'FavoriteButton.saved' : 'FavoriteButton.save',
  });

  const handleClick = e => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentUser) {
      history.push(pathByRouteName('LoginPage', routeConfiguration), {
        from: `${window.location.pathname}${window.location.search}`,
      });
      return;
    }
    if (inProgress) {
      return;
    }
    setInProgress(true);
    dispatch(toggleFavorite(currentUser, listingId, fetchCurrentUser))
      .catch(() => null)
      .finally(() => setInProgress(false));
  };

  return (
    <button
      type="button"
      className={classNames(css.root, { [css.saved]: isSaved, [css.withLabel]: withLabel }, className)}
      onClick={handleClick}
      aria-pressed={isSaved}
      aria-label={label}
      title={label}
    >
      <svg className={css.heart} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M12 20s-7-4.4-9-9a4.7 4.7 0 0 1 9-3 4.7 4.7 0 0 1 9 3c-2 4.6-9 9-9 9Z" />
      </svg>
      {withLabel ? <span>{label}</span> : null}
    </button>
  );
};

export default FavoriteButton;
