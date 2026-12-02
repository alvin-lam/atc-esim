"use client";

import { useState } from "react";

type Stage = { title: string; when: string; steps: string[] };

const GUIDES: Record<"iPhone" | "Android", Stage[]> = {
  iPhone: [
    {
      title: "Install the eSIM",
      when: "Before you leave, on Wi-Fi",
      steps: [
        "Open your order page on another screen to show the QR code.",
        "On your iPhone, open the Camera app and point it at the QR code. When Cellular Plan Detected appears, tap it.",
        "Tap Continue, then tap Add Cellular Plan. On the same iPhone? Tap Install on iPhone on your order page instead.",
        "No camera? Go to Settings > Cellular > Add Cellular Plan > Enter Details Manually, and type the SM-DP+ address and activation code from your order page.",
        'Name the new line "Travel".',
        "Keep your main line as the default for calls and texts.",
      ],
    },
    {
      title: "Turn it on",
      when: "When you land",
      steps: [
        "Go to Settings > Cellular and tap your Travel line.",
        "Turn on This Line, then turn on Data Roaming.",
        "Go back and set Cellular Data to Travel.",
        "Turn off Data Roaming on your main line to avoid roaming charges.",
      ],
    },
  ],
  Android: [
    {
      title: "Install the eSIM",
      when: "Before you leave, on Wi-Fi",
      steps: [
        "Open your order page on another screen to show the QR code.",
        "Samsung: Settings > Connections > SIM manager > Add eSIM > Scan QR code. Pixel: Settings > Network & internet > SIMs > Add SIM > Set up an eSIM.",
        "Scan the QR code. On the same phone? Tap Install on Android on your order page instead.",
        "No camera? On Samsung, tap Scan QR code > Enter activation code. On Pixel, follow the prompts to enter the code by hand. Both codes are on your order page.",
        'Rename the new SIM to "Travel" so it\'s easy to find.',
      ],
    },
    {
      title: "Turn it on",
      when: "When you land",
      steps: [
        "Open your SIM settings and turn on the Travel SIM.",
        "Turn on Roaming for the Travel SIM.",
        "Set Mobile data to the Travel SIM.",
        "Turn off roaming on your main SIM to avoid charges.",
      ],
    },
  ],
};

const TROUBLESHOOTING = [
  ["No signal after landing", "Check that Data Roaming is on for the Travel line, then turn Airplane mode on and off."],
  ['"Unable to add eSIM"', "Make sure you're on Wi-Fi and that your phone is unlocked, then try again."],
  ["Connected but no internet", "Check that mobile data is set to the Travel line, then restart your phone."],
];

export function InstallGuide() {
  const [device, setDevice] = useState<"iPhone" | "Android">("iPhone");
  return (
    <>
      <div role="tablist" aria-label="Your phone" className="inline-flex rounded-full border border-line bg-card p-1">
        {(Object.keys(GUIDES) as ("iPhone" | "Android")[]).map((d) => (
          <button
            key={d}
            role="tab"
            type="button"
            aria-selected={device === d}
            onClick={() => setDevice(d)}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${
              device === d ? "bg-ink text-white" : "text-muted hover:text-ink"
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-5">
        {GUIDES[device].map((stage, si) => (
          <section key={stage.title} className="rounded-2xl border border-line bg-card p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full bg-brand text-sm font-semibold text-white">{si + 1}</span>
              <div>
                <h2 className="font-semibold">{stage.title}</h2>
                <p className="text-sm text-muted">{stage.when}</p>
              </div>
            </div>
            <ol className="mt-4 space-y-3">
              {stage.steps.map((s, i) => (
                <li key={s} className="flex gap-3">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
                    {i + 1}
                  </span>
                  <span className="text-muted">{s}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Troubleshooting</h2>
        <dl className="mt-3 divide-y divide-line rounded-2xl border border-line bg-card">
          {TROUBLESHOOTING.map(([q, a]) => (
            <div key={q} className="px-5 py-4">
              <dt className="font-medium">{q}</dt>
              <dd className="mt-1 text-sm text-muted">{a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-muted">
          Menu names can differ slightly by phone and software version. Steps follow{" "}
          <a href="https://support.apple.com/en-us/118669" target="_blank" rel="noopener" className="text-brand underline underline-offset-2">
            Apple
          </a>
          ,{" "}
          <a href="https://support.google.com/pixelphone/answer/9449293" target="_blank" rel="noopener" className="text-brand underline underline-offset-2">
            Google
          </a>{" "}
          and{" "}
          <a
            href="https://www.samsung.com/uk/support/mobile-devices/galaxy-esim-and-supported-network-carriers/"
            target="_blank"
            rel="noopener"
            className="text-brand underline underline-offset-2"
          >
            Samsung
          </a>{" "}
          help pages.
        </p>
      </section>
    </>
  );
}
