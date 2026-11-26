import { render } from 'preact';
import type { ToolbarController } from '../controller';
import { App } from './App';
import { css } from './styles';

/** Renders the toolbar into its own Shadow DOM, so page styles and toolbar styles never mix. */
export function mountUI(controller: ToolbarController): { unmount(): void } {
  const host = document.createElement('div');
  host.setAttribute('data-flagsmith-toolbar', '');
  host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483000;';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = css;
  const root = document.createElement('div');
  shadow.append(style, root);
  document.body.appendChild(host);
  render(<App controller={controller} />, root);
  return {
    unmount() {
      render(null, root);
      host.remove();
    },
  };
}
