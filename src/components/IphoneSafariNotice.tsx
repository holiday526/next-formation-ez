import { useEffect, useState } from "react";

function isIphoneUsingSafari(): boolean {
  const userAgent = window.navigator.userAgent;
  return (
    /iPhone/i.test(userAgent) &&
    /Safari/i.test(userAgent) &&
    !/(CriOS|FxiOS|EdgiOS|OPiOS|Ddg)/i.test(userAgent)
  );
}

export default function IphoneSafariNotice() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(/iPhone/i.test(window.navigator.userAgent) && !isIphoneUsingSafari());
  }, []);

  if (!isVisible) return null;

  return (
    <aside
      role="status"
      className="flex items-center justify-between gap-4 bg-amber-400 px-4 py-2 text-sm text-slate-950 sm:px-6 lg:px-10"
    >
      <p>For the best experience on iPhone, please open this app in Safari.</p>
      <button
        type="button"
        onClick={() => setIsVisible(false)}
        aria-label="Dismiss Safari recommendation"
        className="shrink-0 rounded px-2 py-1 text-lg leading-none hover:bg-amber-500"
      >
        &times;
      </button>
    </aside>
  );
}
