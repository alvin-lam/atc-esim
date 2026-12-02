import Link from "next/link";

/** Shared layout for the privacy policy and terms of service. */
export function LegalPage({
  title,
  effective,
  intro,
  sections,
}: {
  title: string;
  effective: string;
  intro: React.ReactNode;
  sections: { id: string; heading: string; body: React.ReactNode }[];
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Effective {effective}</p>
      <div className="mt-6 text-base leading-relaxed text-muted">{intro}</div>

      <nav aria-label="Contents" className="mt-8 rounded-2xl border border-line bg-card p-5">
        <p className="text-sm font-semibold">Contents</p>
        {/* Numbered to match the headings, reading down each column (1 to 6, then 7 to 12). */}
        <ol className="mt-2 gap-x-6 text-sm text-muted sm:columns-2">
          {sections.map((s, i) => (
            <li key={s.id} className="flex break-inside-avoid gap-2 py-0.5">
              <span className="w-6 shrink-0 text-right tabular-nums" aria-hidden>
                {i + 1}.
              </span>
              <a href={`#${s.id}`} className="hover:text-ink hover:underline">
                {s.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {sections.map((s, i) => (
        <section key={s.id} id={s.id} className="mt-10 scroll-mt-24">
          <h2 className="text-xl font-semibold tracking-tight">
            {i + 1}. {s.heading}
          </h2>
          <div className="mt-3 space-y-3 leading-relaxed text-muted [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-2 [&_li]:mt-1.5 [&_strong]:text-ink [&_ul]:list-disc [&_ul]:pl-5">
            {s.body}
          </div>
        </section>
      ))}

      <p className="mt-12 text-sm text-muted">
        See also our{" "}
        <Link href="/faq" className="text-brand underline underline-offset-2">
          FAQ
        </Link>
        .
      </p>
    </div>
  );
}
