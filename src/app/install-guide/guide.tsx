"use client";

import { useState } from "react";

type Step = string | { text: string; img: string; alt: string };
type Stage = { title: string; when: string; steps: Step[] };

const shot = (name: string) => `/install-guide/iphone-${name}.webp`;

const GUIDES: Record<"iPhone" | "Android", Stage[]> = {
  iPhone: [
    {
      title: "Install the eSIM",
      when: "Before you leave, on Wi-Fi",
      steps: [
        "Open your order page on another screen to show the QR code. On the same iPhone? Tap Install on iPhone on your order page and skip to Activate eSIM.",
        {
          text: "Open Settings and tap Cellular (Mobile Data in some countries).",
          img: shot("settings"),
          alt: "iPhone Settings with Cellular highlighted",
        },
        {
          text: "Tap Add eSIM. On older iOS versions it's called Add Cellular Plan.",
          img: shot("add-esim"),
          alt: "Cellular settings with Add eSIM highlighted",
        },
        {
          text: "Set Up Cellular: tap Use QR Code and scan the code on your order page. No camera? Tap Enter Details Manually and type the SM-DP+ address and activation code from your order page.",
          img: shot("set-up-cellular"),
          alt: "Set Up Cellular screen with Use QR Code highlighted",
        },
        {
          text: "Activate eSIM: tap Continue. The screen may name the network provider, such as Connect. That's expected.",
          img: shot("activate"),
          alt: "Activate eSIM screen with a Continue button",
        },
        {
          text: "Connecting to network: wait while it activates. This can take a few minutes. Stay on Wi-Fi and don't close the screen.",
          img: shot("connecting"),
          alt: "Activate eSIM screen showing Connecting to network",
        },
        {
          text: 'Cellular Plan Labels: name the new line "Travel" and leave your main line as Primary.',
          img: shot("plan-labels"),
          alt: "Cellular Plan Labels screen with Primary and Travel",
        },
        {
          text: "Default Line: choose Primary, so calls and texts keep using your number.",
          img: shot("default-line"),
          alt: "Default Line screen with Primary selected",
        },
        {
          text: "iMessage & FaceTime: choose Primary, so your Apple ID keeps your number.",
          img: shot("imessage-facetime"),
          alt: "iMessage and FaceTime screen with Primary selected",
        },
        {
          text: "Cellular Data: if you're still at home, choose Primary so you keep your usual data until you leave; you'll switch to Travel when you land. Leave Allow Cellular Data Switching off, so your phone doesn't fall back to your main line's data abroad. Tap Done.",
          img: shot("cellular-data"),
          alt: "Cellular Data screen with Travel selected and Allow Cellular Data Switching off",
        },
        "Your Travel line may show No Service until you arrive. That's normal.",
      ],
    },
    {
      title: "Turn it on",
      when: "When you land",
      steps: [
        "Go to Settings > Cellular and tap your Travel line.",
        {
          text: "Turn on This Line, then turn on Data Roaming. Don't tap Delete eSIM: it can't be installed again.",
          img: shot("data-roaming"),
          alt: "Travel line settings with Turn On This Line and Data Roaming on",
        },
        {
          text: "Go back and set Cellular Data to Travel. Check that Allow Cellular Data Switching is still off.",
          img: shot("cellular-data-travel"),
          alt: "Cellular settings with Cellular Data set to Travel",
        },
        "Turn off Data Roaming on your main line to avoid roaming charges.",
        "Wait a minute for the Travel line to show a local network name, then open a web page to check.",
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
        "Keep your main SIM for calls and texts, and keep it as the mobile data SIM until you land.",
        "Turn off automatic data switching (Samsung: Auto data switching in SIM manager; Pixel: Switch mobile data automatically), so your phone doesn't fall back to your main SIM's data abroad.",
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
  [
    "No signal after landing",
    "Check that Data Roaming is on for the Travel line, then turn Airplane mode on and off.",
  ],
  [
    '"Unable to add eSIM"',
    "Make sure you're on Wi-Fi and that your phone is unlocked, then try again.",
  ],
  [
    "Connected but no internet",
    "Check that mobile data is set to the Travel line, then restart your phone.",
  ],
  [
    "Stuck on Activating",
    "Stay on Wi-Fi and give it up to 15 minutes. Don't delete the eSIM: it can be installed only once. If it still won't finish, restart your phone and contact us with your order number.",
  ],
  [
    "Travel line shows No Service before the trip",
    "That's normal. It connects once you arrive at your destination.",
  ],
];

/** Shows the screen or brand name before a step's first colon in bold, e.g. "Default Line: …". */
function StepText({ text }: { text: string }) {
  const m = text.match(/^([A-Za-z][^:.?]{2,40}):\s(.*)$/);
  if (!m) return <span className="text-muted">{text}</span>;
  return (
    <span className="text-muted">
      <strong className="font-semibold text-ink">{m[1]}:</strong> {m[2]}
    </span>
  );
}

/** A step's screenshot, centered under its text and linked to the full-size image. */
function Shot({ img, alt }: { img: string; alt: string }) {
  return (
    <a
      href={img}
      target="_blank"
      title="Open the full-size screenshot"
      className="mx-auto mt-3 block w-full max-w-[240px] overflow-hidden rounded-2xl border border-line bg-white shadow-sm"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small static screenshots, already compressed */}
      <img src={img} alt={alt} loading="lazy" className="block w-full" />
    </a>
  );
}

export function InstallGuide() {
  const [device, setDevice] = useState<"iPhone" | "Android">("iPhone");
  return (
    <>
      <div
        role="tablist"
        aria-label="Your phone"
        className="inline-flex rounded-full border border-line bg-card p-1"
      >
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
          <section
            key={stage.title}
            className="rounded-2xl border border-line bg-card p-6"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full bg-brand text-sm font-semibold text-white">
                {si + 1}
              </span>
              <div>
                <h2 className="font-semibold">{stage.title}</h2>
                <p className="text-sm text-muted">{stage.when}</p>
              </div>
            </div>
            <ol className="mt-4 space-y-5">
              {stage.steps.map((step, i) => {
                const text = typeof step === "string" ? step : step.text;
                return (
                  <li key={text} className="flex gap-3">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <StepText text={text} />
                      {typeof step !== "string" && (
                        <Shot img={step.img} alt={step.alt} />
                      )}
                    </div>
                  </li>
                );
              })}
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
          Menu names can differ slightly by phone and software version. Steps
          follow{" "}
          <a
            href="https://support.apple.com/en-us/118669"
            target="_blank"
            rel="noopener"
            className="text-brand underline underline-offset-2"
          >
            Apple
          </a>
          ,{" "}
          <a
            href="https://support.google.com/pixelphone/answer/9449293"
            target="_blank"
            rel="noopener"
            className="text-brand underline underline-offset-2"
          >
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
