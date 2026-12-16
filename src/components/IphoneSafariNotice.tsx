import { useEffect, useState } from "react";

function isAppleMobileDevice(): boolean {
  const { userAgent, platform, maxTouchPoints } = window.navigator;
  return (
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (platform === "MacIntel" && maxTouchPoints > 1)
  );
}

function isUsingSafari(): boolean {
  const userAgent = window.navigator.userAgent;
  return (
    /Safari/i.test(userAgent) &&
    !/(CriOS|FxiOS|EdgiOS|OPiOS|Ddg|DuckDuckGo|Brave|Chrome|Chromium|Edg|OPR|Firefox)/i.test(userAgent)
  );
}

export default function IphoneSafariNotice() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(isAppleMobileDevice() && !isUsingSafari());
  }, []);

  if (!isVisible) return null;

  return (
    <aside
      role="status"
      className="flex items-center justify-between gap-4 bg-amber-400 px-4 py-2 text-sm text-slate-950 sm:px-6 lg:px-10"
    >
      <p>
        For the best experience on iPhone or iPad, open this page in Safari and
        add it to your Home Screen. Use your browser&apos;s Share or More menu to
        choose “Open in Safari” if available.
      </p>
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
