import { useExperiment, useFlags, useFlagsmith } from '@flagsmith/flagsmith/react';
import { Check, CreditCard, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PLAN_NAMES, workspace } from '../account';
import { Badge, Card, PageHeader, Segmented } from '../components/ui';
import { BILLING_FLAGS, asNumber } from '../flags';
import { toast } from '../toast';

type Period = 'monthly' | 'annual';

const PRO_MONTHLY = 29;

export function Billing() {
  const flags = useFlags(BILLING_FLAGS);
  const flagsmith = useFlagsmith();
  // Records an exposure for the "Annual plan first" experiment, so this visit counts in Flagsmith.
  useExperiment('pricing_layout');
  const annualFirst = flags.pricing_layout.value === 'annual_first';
  const discount = asNumber(flags.annual_discount.value, 20);
  const trial = asNumber(flags.trial_days.value, 14);
  const periods: Period[] = annualFirst ? ['annual', 'monthly'] : ['monthly', 'annual'];
  const [period, setPeriod] = useState<Period>(periods[0]);
  // The experiment decides which period the page leads with.
  useEffect(() => setPeriod(annualFirst ? 'annual' : 'monthly'), [annualFirst]);
  const proPrice = period === 'annual' ? Math.round(PRO_MONTHLY * (1 - discount / 100)) : PRO_MONTHLY;

  const subscribe = () => {
    flagsmith.trackEvent('subscribe_clicked', { value: period });
    toast(`You’d be on Pro (${period}) now. It’s a demo, so nothing was charged.`);
  };
  const askForHelp = () => {
    flagsmith.trackEvent('help_requested');
    toast('Thanks, we’ll be in touch. (Not really: it’s a demo.)');
  };

  return (
    <>
      <PageHeader
        title="Billing"
        subtitle={
          <>
            {workspace.name} is on the <strong>{PLAN_NAMES[workspace.plan]}</strong> plan
          </>
        }
      />

      <Card
        title="Choose a plan"
        subtitle={`Try Pro free for ${trial} days. No card needed.`}
        flags={['pricing_layout', 'annual_discount', 'trial_days']}
        actions={
          <Segmented
            label="Billing period"
            value={period}
            onChange={setPeriod}
            options={periods.map((option) => ({
              value: option,
              label:
                option === 'annual' ? (
                  <>
                    Annual <span className="save">save {discount}%</span>
                  </>
                ) : (
                  'Monthly'
                ),
            }))}
          />
        }
      >
        <div className="plans">
          <Plan name="Free" price="$0" cadence="forever" features={['3 seats', '30 days of data', 'Funnels with 3 steps']} current={workspace.plan === 'free'} />
          <Plan
            name="Pro"
            price={`$${proPrice}`}
            cadence={period === 'annual' ? 'per seat a month, paid yearly' : 'per seat a month'}
            features={['25 seats', '90 days of data', 'AI Insights', 'CSV export and guests', 'Funnels with 10 steps']}
            popular
            action={
              <button className="button button--primary button--block" type="button" onClick={subscribe}>
                Subscribe {period === 'annual' ? 'yearly' : 'monthly'}
              </button>
            }
          />
          <Plan
            name="Enterprise"
            price="Custom"
            cadence="for larger teams"
            features={['SSO and audit log', 'A year of data', 'EU hosting', 'Scheduled reports']}
            action={
              <button className="button button--block" type="button" onClick={() => toast('Sales will email you within a day. (Not really: it’s a demo.)')}>
                Talk to sales
              </button>
            }
          />
        </div>
        <p className="help-line">
          Not sure which plan fits?{' '}
          <button className="link" type="button" onClick={askForHelp}>
            Ask us
          </button>
        </p>
      </Card>

      <Card title="Payment method" subtitle="How you’ll pay when you upgrade" flags={['upi_autopay']}>
        <div className="methods">
          <label className="method">
            <input type="radio" name="method" defaultChecked />
            <CreditCard size={18} aria-hidden="true" />
            <span className="choice-text">
              <strong>Card</strong>
              <small>Visa, Mastercard, Amex</small>
            </span>
          </label>
          {flags.upi_autopay.enabled && (
            <label className="method">
              <input type="radio" name="method" />
              <Smartphone size={18} aria-hidden="true" />
              <span className="choice-text">
                <strong>UPI AutoPay</strong>
                <small>Pay from any UPI app</small>
              </span>
              <Badge tone="good">New</Badge>
            </label>
          )}
        </div>
      </Card>
    </>
  );
}

function Plan({
  name,
  price,
  cadence,
  features,
  current,
  popular,
  action,
}: {
  name: string;
  price: string;
  cadence: string;
  features: string[];
  current?: boolean;
  popular?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div className={`plan${popular ? ' plan--popular' : ''}`}>
      <div className="plan-head">
        <h3>{name}</h3>
        {popular && <Badge tone="brand">Most popular</Badge>}
        {current && <Badge>Current plan</Badge>}
      </div>
      <p className="plan-price">
        <strong>{price}</strong> <span>{cadence}</span>
      </p>
      <ul>
        {features.map((feature) => (
          <li key={feature}>
            <Check size={15} aria-hidden="true" /> {feature}
          </li>
        ))}
      </ul>
      {action ?? (
        <button className="button button--block" type="button" disabled>
          Your plan
        </button>
      )}
    </div>
  );
}

