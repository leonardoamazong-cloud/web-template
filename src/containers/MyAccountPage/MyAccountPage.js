import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Form as FinalForm } from 'react-final-form';

// Utils
import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { denormalisedResponseEntities } from '../../util/data';
import { createSlug } from '../../util/urlHelpers';
import { isBusinessPageListing, resolveSellerPages } from '../../util/businessPage';
import { getFavoriteIds } from '../../util/favorites';
import { HOME_AREA_KEY, getHomeArea, homeAreaSearch, toHomeArea } from '../../util/homeArea';
import { isScrollingDisabled } from '../../ducks/ui.duck';
import { fetchCurrentUser } from '../../ducks/user.duck';

// Shared components
import {
  Page,
  LayoutSingleColumn,
  NamedLink,
  NamedRedirect,
  ResponsiveImage,
  Form,
  PrimaryButton,
  FieldLocationAutocompleteInput,
  IconSpinner,
} from '../../components';

// Related components
import TopbarContainer from '../TopbarContainer/TopbarContainer';
import FooterContainer from '../FooterContainer/FooterContainer';
import FavoriteButton from '../FavoriteButton/FavoriteButton';

import css from './MyAccountPage.module.css';

const IMAGE_VARIANTS = ['scaled-small', 'scaled-medium'];

// Thunk: load the saved listings and the seller pages of saved products. Client-side only.
const fetchSavedListings = ids => (dispatch, getState, sdk) =>
  sdk.listings
    .query({
      ids: ids.join(','),
      include: ['images', 'author'],
      'fields.image': IMAGE_VARIANTS.map(v => `variants.${v}`),
      'limit.images': 1,
      perPage: 100,
    })
    .then(denormalisedResponseEntities)
    .then(listings => {
      const products = listings.filter(l => !isBusinessPageListing(l));
      return resolveSellerPages(sdk, products, denormalisedResponseEntities).then(pages => ({
        listings,
        sellerPageByProduct: pages,
      }));
    });

// Thunk: save the home area to the current user's private data.
const saveHomeArea = area => (dispatch, getState, sdk) =>
  sdk.currentUser
    .updateProfile({ privateData: { [HOME_AREA_KEY]: area } })
    .then(() => dispatch(fetchCurrentUser({ enforce: true })));

const SavedCard = ({ listing, linkTo, linkSearch }) => {
  const { title } = listing.attributes;
  const first = listing.images?.[0];
  const image = first?.attributes?.variants ? first : null;
  return (
    <div className={css.savedCard}>
      <NamedLink
        className={css.cardLink}
        name="ListingPage"
        params={{ id: linkTo.id.uuid, slug: createSlug(linkTo.attributes.title) }}
        to={linkSearch ? { search: linkSearch } : {}}
      >
        <div className={css.imageWrapper}>
          {image ? (
            <ResponsiveImage
              rootClassName={css.image}
              alt={title}
              image={image}
              variants={IMAGE_VARIANTS}
              sizes="240px"
            />
          ) : null}
        </div>
        <span className={css.cardTitle}>{title}</span>
      </NamedLink>
      <FavoriteButton className={css.favorite} listingId={listing.id.uuid} />
    </div>
  );
};

/**
 * Buyer's account page: "My area" (the map opens there), saved shops and saved products.
 *
 * @component
 * @returns {JSX.Element}
 */
const MyAccountPage = () => {
  const intl = useIntl();
  const dispatch = useDispatch();
  const currentUser = useSelector(state => state.user?.currentUser);
  const isAuthenticated = useSelector(state => state.auth?.isAuthenticated);
  const scrollingDisabled = useSelector(state => isScrollingDisabled(state));

  const favoriteIds = getFavoriteIds(currentUser);
  const favoritesKey = favoriteIds.join(',');
  const homeArea = getHomeArea(currentUser);

  const [saved, setSaved] = useState({ inProgress: false, listings: [], sellerPageByProduct: {} });
  const [areaSaved, setAreaSaved] = useState(false);

  useEffect(() => {
    if (!favoritesKey) {
      setSaved({ inProgress: false, listings: [], sellerPageByProduct: {} });
      return;
    }
    let isMounted = true;
    setSaved(prev => ({ ...prev, inProgress: true }));
    dispatch(fetchSavedListings(favoriteIds))
      .then(result => isMounted && setSaved({ inProgress: false, ...result }))
      .catch(() => isMounted && setSaved(prev => ({ ...prev, inProgress: false })));
    return () => {
      isMounted = false;
    };
  }, [favoritesKey]);

  if (!isAuthenticated) {
    return <NamedRedirect name="LoginPage" state={{ from: '/my-account' }} />;
  }

  // Keep the order the user saved them in (newest first)
  const byId = saved.listings.reduce((acc, l) => ({ ...acc, [l.id.uuid]: l }), {});
  const ordered = favoriteIds.map(id => byId[id]).filter(Boolean);
  const shops = ordered.filter(isBusinessPageListing);
  const products = ordered.filter(l => !isBusinessPageListing(l));

  const title = intl.formatMessage({ id: 'MyAccountPage.title' });

  return (
    <Page title={title} scrollingDisabled={scrollingDisabled}>
      <LayoutSingleColumn topbar={<TopbarContainer />} footer={<FooterContainer />}>
        <div className={css.root}>
          <h1 className={css.title}>{title}</h1>

          {/* My area */}
          <section className={css.section}>
            <h2 className={css.sectionTitle}>
              <FormattedMessage id="MyAccountPage.myAreaTitle" />
            </h2>
            <p className={css.sectionInfo}>
              <FormattedMessage id="MyAccountPage.myAreaInfo" />
            </p>
            {homeArea ? (
              <p className={css.currentArea}>
                <FormattedMessage
                  id="MyAccountPage.currentArea"
                  values={{ area: homeArea.address }}
                />{' '}
                <NamedLink name="SearchPage" to={{ search: homeAreaSearch(homeArea) }}>
                  <FormattedMessage id="MyAccountPage.openMap" />
                </NamedLink>
              </p>
            ) : null}
            <FinalForm
              onSubmit={values => {
                const area = toHomeArea(values?.location?.selectedPlace);
                if (!area) {
                  return;
                }
                setAreaSaved(false);
                return dispatch(saveHomeArea(area)).then(() => setAreaSaved(true));
              }}
              render={({ handleSubmit, submitting, values }) => (
                <Form className={css.areaForm} onSubmit={handleSubmit}>
                  <FieldLocationAutocompleteInput
                    rootClassName={css.locationInput}
                    inputClassName={css.locationField}
                    name="location"
                    id="MyAccountPage.location"
                    placeTypes={['postcode', 'place']}
                    label={intl.formatMessage({ id: 'MyAccountPage.areaLabel' })}
                    placeholder={intl.formatMessage({ id: 'MyAccountPage.areaPlaceholder' })}
                    useDefaultPredictions={false}
                    format={v => v}
                    valueFromForm={values.location}
                  />
                  <PrimaryButton
                    className={css.saveButton}
                    type="submit"
                    inProgress={submitting}
                    disabled={!values?.location?.selectedPlace}
                    ready={areaSaved}
                  >
                    <FormattedMessage id="MyAccountPage.saveArea" />
                  </PrimaryButton>
                </Form>
              )}
            />
          </section>

          {/* Saved shops */}
          <section className={css.section}>
            <h2 className={css.sectionTitle}>
              <FormattedMessage id="MyAccountPage.savedShops" values={{ count: shops.length }} />
            </h2>
            {saved.inProgress ? <IconSpinner /> : null}
            {!saved.inProgress && shops.length === 0 ? (
              <p className={css.empty}>
                <FormattedMessage id="MyAccountPage.noSavedShops" />
              </p>
            ) : null}
            <ul className={css.grid}>
              {shops.map(l => (
                <li key={l.id.uuid}>
                  <SavedCard listing={l} linkTo={l} />
                </li>
              ))}
            </ul>
          </section>

          {/* Saved products */}
          <section className={css.section}>
            <h2 className={css.sectionTitle}>
              <FormattedMessage
                id="MyAccountPage.savedProducts"
                values={{ count: products.length }}
              />
            </h2>
            {!saved.inProgress && products.length === 0 ? (
              <p className={css.empty}>
                <FormattedMessage id="MyAccountPage.noSavedProducts" />
              </p>
            ) : null}
            <ul className={css.grid}>
              {products.map(l => {
                const sellerPage = saved.sellerPageByProduct[l.id.uuid];
                return (
                  <li key={l.id.uuid}>
                    <SavedCard
                      listing={l}
                      linkTo={sellerPage || l}
                      linkSearch={sellerPage ? `?product=${l.id.uuid}` : null}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </LayoutSingleColumn>
    </Page>
  );
};

export default MyAccountPage;
