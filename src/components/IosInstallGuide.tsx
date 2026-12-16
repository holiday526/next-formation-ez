import { useEffect, useState } from "react";

type StandaloneNavigator = Navigator & {
  standalone?: boolean;
};

function isIphoneSafari(): boolean {
  const userAgent = window.navigator.userAgent;
  return (
    /iPhone/i.test(userAgent) &&
    /Safari/i.test(userAgent) &&
    !/(CriOS|FxiOS|EdgiOS|OPiOS|Ddg)/i.test(userAgent)
  );
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as StandaloneNavigator).standalone === true
  );
}

export default function IosInstallGuide() {
  const [isAvailable, setIsAvailable] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setIsAvailable(isIphoneSafari() && !isStandalone());
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  if (!isAvailable) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="mt-2 rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
      >
        Add to Home Screen
      </button>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            aria-describedby="ios-install-description"
            className="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-900 p-5 text-slate-200 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="ios-install-title" className="text-lg font-semibold">
                Add Next Formation EZ to your Home Screen
              </h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close install instructions"
                className="rounded px-2 text-xl leading-none text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                &times;
              </button>
            </div>
            <p
              id="ios-install-description"
              className="mt-3 text-sm text-slate-300"
            >
              Safari on iPhone requires you to add the app manually:
            </p>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-slate-300">
              <li>Tap the Share button in Safari.</li>
              <li>Choose <span className="font-medium text-slate-100">Add to Home Screen</span>.</li>
              <li>Tap <span className="font-medium text-slate-100">Add</span> to confirm.</li>
            </ol>
          </section>
        </div>
      )}
    </>
  );
}
