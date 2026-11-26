import { useExperiment, useFlags, useFlagsmith, useFlagsmithLoading } from '@flagsmith/flagsmith/react';
import { useState } from 'react';
import { DEMO_CUSTOMER, rememberSignIn, signedInCustomer, type Customer } from './customer';

// winter_menu is read here but was never created in Flagsmith: a deliberate mistake
// for the toolbar's setup check to catch. Create it in the dashboard to fix it.
const FLAGS = ['hero_headline', 'free_delivery_banner', 'new_checkout', 'pricing_layout', 'chai_of_the_day', 'dark_mode', 'winter_menu'];

interface Plan {
  id: 'monthly' | 'annual';
  name: string;
  price: string;
  cadence: string;
  note: string;
}

const PLANS: Record<Plan['id'], Plan> = {
  monthly: { id: 'monthly', name: 'Monthly', price: '₹299', cadence: '/month', note: '30 cups. Cancel anytime.' },
  annual: { id: 'annual', name: 'Annual', price: '₹2,999', cadence: '/year', note: '365 cups. Two months free.' },
};

/** A small label that names the flag behind a section, so it's easy to match up with the toolbar. */
function FlagTag({ name }: { name: string }) {
  return (
    <span className="flag-tag" title={`This section is controlled by the Flagsmith flag "${name}"`}>
      ⚑ {name}
    </span>
  );
}

export function App() {
  const flags = useFlags(FLAGS);
  const flagsmith = useFlagsmith();
  const { isLoading, error } = useFlagsmithLoading() ?? { isLoading: false, error: null };
  const [customer, setCustomer] = useState<Customer | null>(signedInCustomer);
  // useExperiment records an exposure for the pricing experiment, so this visit counts.
  const pricing = useExperiment('pricing_layout');
  const dark = flags.dark_mode.enabled;
  const annualFirst = flags.pricing_layout.value === 'annual_first';
  const plans = annualFirst ? [PLANS.annual, PLANS.monthly] : [PLANS.monthly, PLANS.annual];

  const signIn = () => {
    rememberSignIn(true);
    setCustomer(DEMO_CUSTOMER);
    void flagsmith.identify(DEMO_CUSTOMER.identifier, { ...DEMO_CUSTOMER.traits });
  };
  const signOut = () => {
    rememberSignIn(false);
    setCustomer(null);
    void flagsmith.logout();
  };

  return (
    <div className="shop" data-theme={dark ? 'dark' : 'light'}>
      {flags.free_delivery_banner.enabled && (
        <div className="delivery-banner">
          <span>🛵 {String(flags.free_delivery_banner.value ?? 'Free delivery today')}</span>
          <FlagTag name="free_delivery_banner" />
        </div>
      )}

      <header className="site-header">
        <a className="brand" href="/">
          <img src="/favicon.svg" alt="" width="30" height="30" />
          Chai &amp; Co.
        </a>
        <nav>
          <a href="#plans">Plans</a>
          <a href="#checkout">Checkout</a>
        </nav>
        <span className="theme-flag">
          {dark ? 'Dark theme' : 'Light theme'} <FlagTag name="dark_mode" />
        </span>
        {customer ? (
          <span className="account">
            Hi, {customer.name}
            <button className="link-button" onClick={signOut}>
              Sign out
            </button>
          </span>
        ) : (
          <button className="button small" onClick={signIn}>
            Sign in as {DEMO_CUSTOMER.name}
          </button>
        )}
      </header>

      {error && <p className="notice">Couldn't reach Flagsmith: {error.message}. Is it running? Try `pnpm flagsmith:up`.</p>}

      <main>
        <section className="hero">
          <div className="hero-copy">
            <FlagTag name="hero_headline" />
            <h1>{isLoading ? 'Brewing…' : String(flags.hero_headline.value ?? '')}</h1>
            <p className="lede">Hand-brewed in small batches and delivered hot across Bengaluru, from first light to last call.</p>
            <div className="hero-actions">
              <a className="button primary" href="#plans">
                See plans
              </a>
              <a className="button" href="#checkout">
                Order a cup
              </a>
            </div>
          </div>
          <aside className="special">
            <FlagTag name="chai_of_the_day" />
            <p className="special-label">Chai of the day</p>
            <p className="special-name">{String(flags.chai_of_the_day.value ?? 'Masala chai')}</p>
            <p className="special-note">Brewed fresh every morning. ₹89 a cup.</p>
          </aside>
        </section>

        {flags.winter_menu.enabled && <WinterMenu />}
        <Plans plans={plans} annualFirst={annualFirst} experiment={pricing?.experiment} />
        <Checkout newCheckout={flags.new_checkout.enabled} />
      </main>

      <footer className="site-footer">
        Chai &amp; Co. is a demo shop for <strong>Flagsmith Toolbar</strong>. Every labelled section is driven by a flag in a
        self-hosted Flagsmith. Click <strong>Flags</strong> in the corner, or press <kbd>Shift</kbd>+<kbd>F</kbd>. Sign in to
        join the pricing experiment.
      </footer>
    </div>
  );
}

function WinterMenu() {
  return (
    <section className="section winter" id="winter">
      <div className="section-head">
        <h2>Winter specials</h2>
        <FlagTag name="winter_menu" />
      </div>
      <div className="winter-items">
        <article>
          <h3>Gur adrak chai</h3>
          <p>Jaggery, fresh ginger, a pinch of black pepper. ₹99</p>
        </article>
        <article>
          <h3>Kesar badam doodh</h3>
          <p>Saffron and almond milk, no tea at all. ₹119</p>
        </article>
      </div>
    </section>
  );
}

function Plans({ plans, annualFirst, experiment }: { plans: Plan[]; annualFirst: boolean; experiment?: { name: string; inExperiment: boolean } }) {
  const flagsmith = useFlagsmith();
  const [chosen, setChosen] = useState<string | null>(null);
  const showing = <strong>{annualFirst ? 'annual first' : 'monthly first'}</strong>;
  return (
    <section className="section" id="plans">
      <div className="section-head">
        <h2>Chai subscriptions</h2>
        <FlagTag name="pricing_layout" />
      </div>
      <p className="section-note">
        {experiment?.inExperiment ? (
          <>
            You're in the <strong>{experiment.name}</strong> experiment, seeing {showing}.
          </>
        ) : (
          <>An experiment splits signed-in customers 50/50 on which plan comes first. You're seeing {showing}.</>
        )}
      </p>
      <div className="plans">
        {plans.map((plan, index) => (
          <article className={`plan${index === 0 ? ' featured' : ''}`} key={plan.id}>
            {index === 0 && <span className="pill">{plan.id === 'annual' ? 'Best value' : 'Most popular'}</span>}
            <h3>{plan.name}</h3>
            <p className="price">
              {plan.price}
              <span>{plan.cadence}</span>
            </p>
            <p className="plan-note">{plan.note}</p>
            <button
              className={`button${index === 0 ? ' primary' : ''}`}
              onClick={() => {
                // A conversion event for Flagsmith Experimentation. The toolbar's Events tab shows it.
                flagsmith.trackEvent('subscribe_clicked', { value: plan.id });
                setChosen(plan.name);
              }}
            >
              Subscribe
            </button>
          </article>
        ))}
      </div>
      {chosen && <p className="toast">Nice choice: {chosen}. This is a demo, so nothing was charged.</p>}
    </section>
  );
}

function Checkout({ newCheckout }: { newCheckout: boolean }) {
  const flagsmith = useFlagsmith();
  const [paid, setPaid] = useState(false);
  const pay = () => {
    flagsmith.trackEvent('checkout_completed', { value: newCheckout ? 'one_tap' : 'classic' });
    setPaid(true);
  };
  return (
    <section className="section" id="checkout">
      <div className="section-head">
        <h2>Checkout</h2>
        <FlagTag name="new_checkout" />
      </div>
      {newCheckout ? (
        <div className="checkout one-tap">
          <span className="pill new">New</span>
          <h3>One-tap checkout</h3>
          <p>1 × Kashmiri kahwa · ₹89</p>
          <p className="saved">Paying with UPI · priya@okchai</p>
          <button className="button primary big" onClick={pay}>
            Pay ₹89 with UPI
          </button>
        </div>
      ) : (
        <form
          className="checkout classic"
          onSubmit={(event) => {
            event.preventDefault();
            pay();
          }}
        >
          <ol className="steps">
            <li className="active">Address</li>
            <li>Payment</li>
            <li>Review</li>
          </ol>
          <label>
            Delivery address
            <input defaultValue="12 MG Road, Bengaluru 560001" />
          </label>
          <label>
            Phone
            <input defaultValue="+91 98765 43210" />
          </label>
          <button className="button primary" type="submit">
            Continue to payment
          </button>
        </form>
      )}
      {paid && <p className="toast">Order placed. Your chai is on its way (not really, it's a demo).</p>}
    </section>
  );
}

export function MissingConfig() {
  return (
    <div className="shop" data-theme="light">
      <main>
        <section className="section setup">
          <h1>Almost there</h1>
          <p>The demo doesn't know which Flagsmith to talk to yet. From the repo root, run:</p>
          <pre>{'pnpm flagsmith:up\npnpm seed\npnpm dev'}</pre>
          <p>
            <code>pnpm seed</code> sets up the demo project in your self-hosted Flagsmith and writes{' '}
            <code>examples/chai-shop/.env.local</code>.
          </p>
        </section>
      </main>
    </div>
  );
}
