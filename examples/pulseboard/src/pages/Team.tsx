import { useFlags } from '@flagsmith/flagsmith/react';
import { ScrollText, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { workspace } from '../account';
import { Avatar, Badge, Card, Locked, PageHeader } from '../components/ui';
import { auditLog, members, whole } from '../data';
import { TEAM_FLAGS, asNumber } from '../flags';
import { toast } from '../toast';

export function Team() {
  const flags = useFlags(TEAM_FLAGS);
  const seats = asNumber(flags.seat_limit.value, 3);
  const used = members.length;
  const full = used >= seats;

  return (
    <>
      <PageHeader title="Team" subtitle={`${used} people in ${workspace.name}`}>
        <button
          className="button button--primary"
          type="button"
          disabled={full}
          title={full ? 'Every seat on your plan is taken' : undefined}
          onClick={() => toast('Invite sent. It’s a demo, so it went nowhere.')}
        >
          <UserPlus size={15} aria-hidden="true" /> Invite people
        </button>
      </PageHeader>

      <Card title="Seats" subtitle={full ? 'Every seat is taken. Upgrade for more.' : 'Room to grow'} flags={['seat_limit']}>
        <div className="seats">
          <span className={`bar bar--tall${full ? ' bar--warn' : ''}`}>
            <span style={{ width: `${Math.min(100, (used / seats) * 100)}%` }} />
          </span>
          <p>
            <strong>
              {used} of {whole.format(seats)}
            </strong>{' '}
            seats used
          </p>
        </div>
      </Card>

      <Card title="Members">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Last active</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.email}>
                <td>
                  <span className="person">
                    <Avatar name={member.name} size={28} />
                    <span>
                      <strong>{member.name}</strong>
                      <small>{member.email}</small>
                    </span>
                  </span>
                </td>
                <td>{member.role === 'Admin' ? <Badge tone="brand">Admin</Badge> : <Badge>Member</Badge>}</td>
                <td className="muted">{member.active}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="two-col">
        <Card
          title={
            <>
              <ShieldCheck size={16} aria-hidden="true" /> Single sign-on
            </>
          }
          flags={['sso_login']}
        >
          {flags.sso_login.enabled ? (
            <div className="setting-row">
              <div>
                <strong>SAML 2.0 with Okta</strong>
                <p>Everyone signs in with their company account. Passwords are off.</p>
              </div>
              <Badge tone="good">Active</Badge>
            </div>
          ) : (
            <Locked plan="Enterprise">Let everyone sign in with your company’s identity provider.</Locked>
          )}
        </Card>
        <Card
          title={
            <>
              <Users size={16} aria-hidden="true" /> Guests
            </>
          }
          flags={['guest_access']}
        >
          {flags.guest_access.enabled ? <GuestToggle /> : <Locked plan="Pro">Share dashboards with clients and investors, read-only.</Locked>}
        </Card>
      </div>

      <Card
        title={
          <>
            <ScrollText size={16} aria-hidden="true" /> Audit log
          </>
        }
        flags={['audit_log']}
      >
        {flags.audit_log.enabled ? (
          <ul className="audit">
            {auditLog.map((entry) => (
              <li key={entry.what}>
                <Avatar name={entry.who} size={24} />
                <span className="audit-text">
                  <strong>{entry.who}</strong> {entry.what}
                </span>
                <time>{entry.when}</time>
              </li>
            ))}
          </ul>
        ) : (
          <Locked plan="Enterprise">See who changed what in {workspace.name}, and when.</Locked>
        )}
      </Card>
    </>
  );
}

function GuestToggle() {
  const [on, setOn] = useState(true);
  return (
    <div className="setting-row">
      <div>
        <strong>Read-only guests</strong>
        <p>Guests can view dashboards but can’t change anything.</p>
      </div>
      <button className={`switch${on ? ' is-on' : ''}`} type="button" role="switch" aria-checked={on} aria-label="Allow read-only guests" onClick={() => setOn(!on)}>
        <span />
      </button>
    </div>
  );
}
