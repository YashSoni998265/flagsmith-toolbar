import { useState } from 'preact/hooks';
import type { ToolbarController } from '../controller';
import { parseTraits } from '../personas';
import type { ToolbarState } from '../store';
import type { Persona } from '../types';

interface Props {
  controller: ToolbarController;
  state: ToolbarState;
}

export function ViewAsTab({ controller, state }: Props) {
  const personas = controller.options.personas ?? [];
  const identity = controller.flagsmith.identity;
  const loading = state.personaStatus === 'loading';
  return (
    <div class="fst-stack">
      <div class="fst-card">
        <div class="fst-muted">Viewing the page as</div>
        <div class="fst-current-name">{state.persona?.name ?? (identity ? `Identity ${identity}` : 'Yourself (anonymous visitor)')}</div>
        {loading && <p class="fst-muted">Asking Flagsmith for this user's flags…</p>}
        {state.personaError && <p class="fst-error">{state.personaError}</p>}
        {state.persona && (
          <p>
            <button class="fst-btn" disabled={loading} onClick={() => void controller.backToMe()}>
              Back to my view
            </button>
          </p>
        )}
      </div>

      {personas.length > 0 && <div class="fst-section-title">Ready-made users</div>}
      {personas.length > 0 && (
        <ul class="fst-personas">
          {personas.map((persona) => (
            <PersonaCard controller={controller} persona={persona} active={state.persona?.name === persona.name} disabled={loading} />
          ))}
        </ul>
      )}

      <div class="fst-section-title">Any user</div>
      <CustomUser controller={controller} disabled={loading} />

      <p class="fst-note">
        Flagsmith works out each user's flags live, with its real segments and splits. Users without an identity are
        transient, so Flagsmith saves nothing.
      </p>
    </div>
  );
}

function PersonaCard({ controller, persona, active, disabled }: { controller: ToolbarController; persona: Persona; active: boolean; disabled: boolean }) {
  const traits = Object.entries(persona.traits ?? {});
  return (
    <li class={`fst-persona${active ? ' is-active' : ''}`}>
      <div>
        <div class="fst-persona-name">{persona.name}</div>
        {persona.description && <div class="fst-muted">{persona.description}</div>}
        {(persona.identifier || traits.length > 0) && (
          <div class="fst-chips">
            {persona.identifier && <span class="fst-chip fst-chip--identity">identity: {persona.identifier}</span>}
            {traits.map(([key, value]) => (
              <span class="fst-chip">
                {key}: {String(value)}
              </span>
            ))}
          </div>
        )}
      </div>
      <button class={`fst-btn${active ? '' : ' fst-btn--primary'}`} disabled={active || disabled} onClick={() => void controller.viewAs(persona)}>
        {active ? 'Viewing' : 'View as'}
      </button>
    </li>
  );
}

function CustomUser({ controller, disabled }: { controller: ToolbarController; disabled: boolean }) {
  const [identifier, setIdentifier] = useState('');
  const [traitsText, setTraitsText] = useState('country=IN\nplan=pro');
  return (
    <form
      class="fst-card fst-form"
      onSubmit={(event) => {
        event.preventDefault();
        const traits = parseTraits(traitsText);
        const id = identifier.trim();
        const summary = Object.entries(traits)
          .map(([key, value]) => `${key}=${value}`)
          .join(', ');
        void controller.viewAs({
          name: id || (summary ? `Custom user (${summary})` : 'Custom user'),
          ...(id ? { identifier: id } : {}),
          traits,
        });
      }}
    >
      <div>
        <label class="fst-label" for="fst-identifier">
          Identity (optional, uses that user's overrides)
        </label>
        <input id="fst-identifier" class="fst-input" placeholder="e.g. asha-beta-tester" value={identifier} onInput={(event) => setIdentifier(event.currentTarget.value)} />
      </div>
      <div>
        <label class="fst-label" for="fst-traits">
          Traits, one per line as key=value
        </label>
        <textarea id="fst-traits" class="fst-input fst-mono" rows={3} value={traitsText} onInput={(event) => setTraitsText(event.currentTarget.value)} />
      </div>
      <div>
        <button class="fst-btn fst-btn--primary" type="submit" disabled={disabled}>
          View as this user
        </button>
      </div>
    </form>
  );
}
