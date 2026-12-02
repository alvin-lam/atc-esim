/**
 * Explains the difference between Hong Kong IP and local IP plans, for the
 * countries where both are sold. Shown on country and plan pages.
 */
export function IpRouteNote({ countryCode, countryName }: { countryCode: string; countryName: string }) {
  const china = countryCode === "CN";
  return (
    <div className="rounded-2xl border border-line bg-card p-5 text-sm">
      <h2 className="font-semibold">Hong Kong IP or Local IP?</h2>
      <p className="mt-1 text-muted">Plans for {countryName} come in two versions. Data, speed and validity are the same.</p>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-paper p-3">
          <dt className="font-medium">Hong Kong IP</dt>
          <dd className="mt-1 text-muted">
            Your internet traffic is routed through Hong Kong, so websites and apps see you as being in Hong Kong.
            {china
              ? " In mainland China, this usually means Google, WhatsApp, Instagram and other apps blocked there still work."
              : " It usually costs less and works well for maps, messaging and browsing."}
          </dd>
        </div>
        <div className="rounded-xl bg-paper p-3">
          <dt className="font-medium">Local IP</dt>
          <dd className="mt-1 text-muted">
            You get an IP address in {countryName}, so local apps, banking and streaming services see you as being
            there.
            {china && " In mainland China, Google, WhatsApp, Instagram and similar apps are blocked on a local IP."}
          </dd>
        </div>
      </dl>
    </div>
  );
}
