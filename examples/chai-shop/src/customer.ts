/**
 * A pretend login. Signing in identifies a real customer to Flagsmith, the way a
 * real shop would after login, so segments and the pricing experiment apply.
 */
export const DEMO_CUSTOMER = {
  identifier: 'kabir',
  name: 'Kabir',
  traits: { country: 'IN', plan: 'free' },
} as const;

const KEY = 'chai-shop-signed-in';

export type Customer = typeof DEMO_CUSTOMER;

export function signedInCustomer(): Customer | null {
  try {
    return window.localStorage.getItem(KEY) === DEMO_CUSTOMER.identifier ? DEMO_CUSTOMER : null;
  } catch {
    return null;
  }
}

export function rememberSignIn(signedIn: boolean): void {
  try {
    if (signedIn) window.localStorage.setItem(KEY, DEMO_CUSTOMER.identifier);
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the sign-in still works until the page reloads.
  }
}
