import React from 'react';
import { useSelector } from 'react-redux';
import classNames from 'classnames';

// Utils
import { useConfiguration } from '../../context/configurationContext';
import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { PLANS, PLAN_ORDER, PLAN_PLUS, getUserPlan } from '../../util/plans';
import { isScrollingDisabled } from '../../ducks/ui.duck';

// Shared components
import { Page, LayoutSingleColumn, NamedLink, ExternalLink } from '../../components';

// Related components
import TopbarContainer from '../TopbarContainer/TopbarContainer';
import FooterContainer from '../FooterContainer/FooterContainer';

import css from './PlansPage.module.css';

/**
 * Payment links for paid plans (e.g. Stripe Payment Links). Leave empty until payments are set
 * up: the button then says that online payment is coming soon.
 */
const PAYMENT_LINKS = {
  plus: '',
  pro: '',
};

// Features per plan. A plan includes everything in the plans before it.
const FEATURES = {
  free: [
    'PlansPage.feature.businessPage',
    'PlansPage.feature.map',
    'PlansPage.feature.categories',
    'PlansPage.feature.products',
    'PlansPage.feature.captions',
  ],
  plus: ['PlansPage.feature.website', 'PlansPage.feature.socialLinks', 'PlansPage.feature.video'],
  pro: ['PlansPage.feature.featured', 'PlansPage.feature.topPlacement'],
};

const CheckIcon = () => (
  <svg className={css.checkIcon} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

const PlanCard = props => {
  const { plan, previousPlan, isCurrent, isLoggedIn, intl } = props;
  const paymentLink = PAYMENT_LINKS[plan.id];
  const isFree = plan.id === 'free';
  const isPopular = plan.id === PLAN_PLUS;

  const action = isCurrent ? (
    <span className={css.currentPlan}>
      <FormattedMessage id="PlansPage.currentPlan" />
    </span>
  ) : isFree ? (
    isLoggedIn ? null : (
      <NamedLink className={css.secondaryButton} name="SignupPage">
        <FormattedMessage id="PlansPage.startFree" />
      </NamedLink>
    )
  ) : paymentLink ? (
    <ExternalLink className={css.primaryButton} href={paymentLink}>
      <FormattedMessage id="PlansPage.choosePlan" values={{ plan: plan.name }} />
    </ExternalLink>
  ) : (
    <span className={css.comingSoon}>
      <FormattedMessage id="PlansPage.paymentsComingSoon" />
    </span>
  );

  return (
    <li className={classNames(css.card, { [css.cardHighlighted]: plan.featured })}>
      {isPopular ? (
        <span className={css.popularBadge}>
          <FormattedMessage id="PlansPage.popular" />
        </span>
      ) : null}
      <h2 className={css.planName}>{plan.name}</h2>
      <p className={css.price}>
        <span className={css.priceAmount}>{plan.price}</span>
        <span className={css.pricePeriod}>
          <FormattedMessage id="PlansPage.perMonth" />
        </span>
      </p>
      <p className={css.photos}>
        <FormattedMessage id="PlansPage.photos" values={{ count: plan.maxPhotos }} />
      </p>

      <ul className={css.features}>
        {previousPlan ? (
          <li className={css.featureIncludes}>
            <FormattedMessage id="PlansPage.everythingIn" values={{ plan: previousPlan.name }} />
          </li>
        ) : null}
        {FEATURES[plan.id].map(id => (
          <li key={id} className={css.feature}>
            <CheckIcon />
            {intl.formatMessage({ id })}
          </li>
        ))}
      </ul>

      <div className={css.action}>{action}</div>
    </li>
  );
};

/**
 * Seller plans page: Free / Plus / Pro. Each plan includes everything in the plans before it.
 * Logged-in sellers see their current plan.
 *
 * @component
 * @returns {JSX.Element}
 */
const PlansPage = () => {
  const intl = useIntl();
  const config = useConfiguration();
  const currentUser = useSelector(state => state.user?.currentUser);
  const scrollingDisabled = useSelector(state => isScrollingDisabled(state));
  const currentPlan = currentUser ? getUserPlan(currentUser) : null;

  const title = intl.formatMessage(
    { id: 'PlansPage.schemaTitle' },
    { marketplaceName: config.marketplaceName }
  );

  return (
    <Page title={title} scrollingDisabled={scrollingDisabled}>
      <LayoutSingleColumn topbar={<TopbarContainer />} footer={<FooterContainer />}>
        <div className={css.root}>
          <header className={css.header}>
            <h1 className={css.title}>
              <FormattedMessage id="PlansPage.title" />
            </h1>
            <p className={css.subtitle}>
              <FormattedMessage id="PlansPage.subtitle" />
            </p>
          </header>

          <ul className={css.cards}>
            {PLAN_ORDER.map((planId, index) => (
              <PlanCard
                key={planId}
                plan={PLANS[planId]}
                previousPlan={index > 0 ? PLANS[PLAN_ORDER[index - 1]] : null}
                isCurrent={currentPlan?.id === planId}
                isLoggedIn={!!currentUser}
                intl={intl}
              />
            ))}
          </ul>

          <p className={css.note}>
            <FormattedMessage id="PlansPage.note" />
          </p>
        </div>
      </LayoutSingleColumn>
    </Page>
  );
};

export default PlansPage;
