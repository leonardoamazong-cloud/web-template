import React, { Component } from 'react';
import classNames from 'classnames';

import { injectIntl, intlShape } from '../../../util/reactIntl';
import { propTypes } from '../../../util/types';
import { formatMoney } from '../../../util/currency';
import { ensureListing } from '../../../util/data';
import { isPriceVariationsEnabled } from '../../../util/configHelpers';

import { getCategoryColor } from '../CategoryTabs/categoryColors';
import { getUserPlan } from '../../../util/plans';
import { CategoryIcon } from './categoryIcons';
import css from './SearchMapPriceLabel.module.css';

// Max characters of the business name shown on a map marker
const MAX_MARKER_NAME_LENGTH = 22;

/**
 * SearchMapPriceLabel component
 * TODO: change to functional component
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {string} [props.rootClassName] - Custom class that extends the default class for the root element
 * @param {propTypes.listing} props.listing - The listing
 * @param {Function} props.onListingClicked - The function to handle the listing click
 * @param {Object} props.config - The configuration
 * @param {intlShape} props.intl - The intl object
 * @returns {JSX.Element}
 */
class SearchMapPriceLabel extends Component {
  shouldComponentUpdate(nextProps) {
    const currentListing = ensureListing(this.props.listing);
    const nextListing = ensureListing(nextProps.listing);
    const isSameListing = currentListing.id.uuid === nextListing.id.uuid;
    const hasSamePrice = currentListing.attributes.price === nextListing.attributes.price;
    const hasSameActiveStatus = this.props.isActive === nextProps.isActive;
    const hasSameRefreshToken =
      this.props.mapComponentRefreshToken === nextProps.mapComponentRefreshToken;

    return !(isSameListing && hasSamePrice && hasSameActiveStatus && hasSameRefreshToken);
  }

  render() {
    const {
      className,
      rootClassName,
      listing,
      onListingClicked,
      intl,
      isActive,
      config,
    } = this.props;
    const currentListing = ensureListing(listing);
    const { price, publicData, title } = currentListing.attributes;

    // Create formatted price if currency is known or alternatively show just the unknown currency.
    const formattedPrice =
      price && price.currency === config.currency
        ? formatMoney(intl, price)
        : price?.currency
        ? price.currency
        : null;

    const priceValue = formattedPrice
      ? intl.formatMessage({ id: 'SearchMapPriceLabel.price' }, { priceValue: formattedPrice })
      : null;

    const validListingTypes = config.listing.listingTypes;
    const foundListingTypeConfig = validListingTypes.find(
      conf => conf.listingType === publicData?.listingType
    );
    const isPriceVariationsInUse = isPriceVariationsEnabled(publicData, foundListingTypeConfig);
    const hasMultiplePriceVariants =
      isPriceVariationsInUse && publicData?.priceVariants?.length > 1;

    const priceMessage = hasMultiplePriceVariants
      ? intl.formatMessage({ id: 'SearchMapInfoCard.priceStartingFrom' }, { priceValue })
      : intl.formatMessage({ id: 'SearchMapInfoCard.price' }, { priceValue });

    // Listings without a price (e.g. inquiry listings) show their category icon instead,
    // tinted with the category color. Clicking it opens a card with the business name.
    const businessName = publicData?.isyeriAdi || title || '';
    const nameLabel =
      businessName.length > MAX_MARKER_NAME_LENGTH
        ? `${businessName.slice(0, MAX_MARKER_NAME_LENGTH - 1)}…`
        : businessName;
    const showName = !formattedPrice;
    const categoryColor = getCategoryColor(
      publicData?.categoryLevel1,
      config.categoryConfiguration?.categories
    );
    const colorStyle = categoryColor
      ? { '--markerBg': categoryColor.bg, '--markerText': categoryColor.text }
      : null;

    // Sellers on the Pro plan get a larger marker with a star
    const isFeatured = getUserPlan(listing?.author).featured;

    // Products are shown on the map with their own photo
    const variants = currentListing?.images?.[0]?.attributes?.variants || {};
    const photoVariant =
      variants['listing-card'] || variants['scaled-small'] || Object.values(variants)[0];
    const photoUrl = photoVariant?.url;

    const classes = classNames(rootClassName || css.root, className);
    const priceLabelClasses = classNames(css.priceLabel, {
      [css.featuredLabel]: showName && isFeatured,
      [css.mapLabelActive]: isActive,
      [css.noPriceSetLabel]: !formattedPrice && !showName,
      [css.nameLabel]: showName,
      [css.iconLabel]: showName,
    });
    const caretClasses = classNames(css.caret, { [css.caretActive]: isActive });

    const ariaLabel = priceValue
      ? priceMessage
      : showName && businessName
      ? businessName
      : intl.formatMessage({ id: 'SearchMapPriceLabel.screenreader.mapMarkerWithoutPrice' });

    return (
      <button
        className={classes}
        onClick={() => onListingClicked(currentListing)}
        aria-label={photoUrl ? title : ariaLabel}
        style={colorStyle}
      >
        <div className={css.caretShadow} />
        {photoUrl ? (
          <div
            className={classNames(css.photoLabel, {
              [css.photoLabelActive]: isActive,
              [css.photoLabelFeatured]: isFeatured,
            })}
            title={title}
          >
            <img className={css.photo} src={photoUrl} alt="" />
            {isFeatured ? (
              <span className={css.featuredStar} aria-hidden="true">
                ★
              </span>
            ) : null}
          </div>
        ) : (
        <div className={priceLabelClasses} title={showName ? nameLabel : undefined}>
          {showName ? (
            <>
              <CategoryIcon categoryId={publicData?.categoryLevel1} className={css.categoryIcon} />
              {isFeatured ? (
                <span className={css.featuredStar} aria-hidden="true">
                  ★
                </span>
              ) : null}
            </>
          ) : (
            priceMessage
          )}
        </div>
        )}
        <div className={classNames(caretClasses, { [css.nameCaret]: showName })} />
      </button>
    );
  }
}

export default injectIntl(SearchMapPriceLabel);
