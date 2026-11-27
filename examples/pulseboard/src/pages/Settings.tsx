import { useFlags } from '@flagsmith/flagsmith/react';
import { Copy, Globe, Hash, KeyRound, Mail, Webhook } from 'lucide-react';
import type { ReactNode } from 'react';
import { workspace } from '../account';
import { Badge, Card, PageHeader } from '../components/ui';
import { whole } from '../data';
import { SETTINGS_FLAGS, asNumber } from '../flags';
import { toast } from '../toast';

export function Settings() {
  const flags = useFlags(SETTINGS_FLAGS);
  const rate = asNumber(flags.api_rate_limit.value, 100);
  const slack = flags.slack_integration.enabled;
  const eu = flags.eu_data_residency.enabled;

  return (
    <>
      <PageHeader title="Settings" subtitle={`The ${workspace.name} workspace`} />

      <Card title="Integrations" subtitle="Send alerts where your team already works" flags={['slack_integration', 'webhooks_v2']}>
        <div className="integrations">
          <Integration
            icon={<Hash size={18} />}
            name="Slack"
            status={slack ? <Badge tone="good">Connected</Badge> : <Badge tone="warn">Temporarily unavailable</Badge>}
            detail={slack ? 'Drops and spikes go to #product-alerts.' : 'Paused while Slack’s API has an incident. Your alerts are queued and will be sent.'}
          />
          <Integration
            icon={<Webhook size={18} />}
            name="Webhooks"
            status={flags.webhooks_v2.enabled ? <Badge tone="brand">New: retries and signing</Badge> : <Badge>Classic</Badge>}
            detail={flags.webhooks_v2.enabled ? 'Signed with HMAC and retried for 24 hours if your server is down.' : 'One attempt per event. No signature.'}
          />
          <Integration icon={<Mail size={18} />} name="Email" status={<Badge tone="good">On</Badge>} detail="3 people get alerts by email." />
        </div>
      </Card>

      <Card
        title={
          <>
            <Globe size={16} aria-hidden="true" /> Where your data lives
          </>
        }
        subtitle="Pick a region before you send your first event"
        flags={['eu_data_residency']}
      >
        <div className="regions">
          <label className="region">
            <input type="radio" name="region" defaultChecked />
            <span className="choice-text">
              <strong>United States</strong>
              <small>Virginia</small>
            </span>
          </label>
          <label className={`region${eu ? '' : ' is-disabled'}`}>
            <input type="radio" name="region" disabled={!eu} />
            <span className="choice-text">
              <strong>European Union</strong>
              <small>{eu ? 'Frankfurt' : 'For workspaces billed in the EU'}</small>
            </span>
          </label>
        </div>
      </Card>

      <Card
        title={
          <>
            <KeyRound size={16} aria-hidden="true" /> API
          </>
        }
        subtitle={`${whole.format(rate)} requests a minute on your plan`}
        flags={['api_rate_limit']}
      >
        <div className="api-key">
          <code>pb_live_9f2c••••••••••••3e1a</code>
          <button className="button button--small" type="button" onClick={() => toast('The real key never leaves the server. This one is made up.')}>
            <Copy size={14} aria-hidden="true" /> Copy
          </button>
        </div>
      </Card>
    </>
  );
}

function Integration({ icon, name, status, detail }: { icon: ReactNode; name: string; status: ReactNode; detail: string }) {
  return (
    <div className="integration">
      <span className="integration-icon" aria-hidden="true">
        {icon}
      </span>
      <div>
        <div className="integration-name">
          <strong>{name}</strong>
          {status}
        </div>
        <p>{detail}</p>
      </div>
    </div>
  );
}
