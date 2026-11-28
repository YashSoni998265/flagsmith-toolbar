/** Shown until `pnpm seed` has written examples/pulseboard/.env.local. */
export function MissingConfig() {
  return (
    <main className="missing">
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="48" height="48" alt="" />
      <h1>Almost there</h1>
      <p>Pulseboard needs a Flagsmith to talk to. From the repo folder, run:</p>
      <pre>
        <code>{'pnpm flagsmith:up\npnpm seed\npnpm dev'}</code>
      </pre>
      <p>
        <code>pnpm seed</code> sets up self-hosted Flagsmith and writes <code>examples/pulseboard/.env.local</code>.
      </p>
    </main>
  );
}
