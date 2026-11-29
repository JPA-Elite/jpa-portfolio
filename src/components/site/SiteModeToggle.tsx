"use client";

import { useEffect, useState } from "react";

const PROFESSIONAL_LABEL = "Switch to Professional Mode";
const SOCIAL_LABEL = "Switch to Social Mode";

export function SiteModeToggle({
  professional_domain,
  social_domain,
  landing_domain,
}: {
  professional_domain: string;
  social_domain: string;
  landing_domain: string;
}) {
  const social_host = social_domain || landing_domain;
  const [is_professional, set_is_professional] = useState(false);
  const [visible, set_visible] = useState(true);

  useEffect(() => {
    set_is_professional(window.location.hostname === professional_domain);
    if (!professional_domain || !social_host) set_visible(false);
  }, [professional_domain, social_host]);

  if (!visible) return null;

  const switch_mode = () => {
    const host = is_professional ? social_host : professional_domain;
    if (!host) return;
    const port = window.location.port ? `:${window.location.port}` : "";
    window.location.href = `${window.location.protocol}//${host}${port}${window.location.pathname}`;
  };

  return (
    <div className="social-footer__mode-toggle" id="modeToggleContainer">
      <span className="social-footer__mode-label" id="modeToggleLabel">
        {is_professional ? SOCIAL_LABEL : PROFESSIONAL_LABEL}
      </span>
      <button
        id="modeToggleBtn"
        className="social-footer__mode-btn"
        type="button"
        aria-label="Toggle mode"
        onClick={switch_mode}
      >
        <ion-icon name="swap-horizontal-outline" />
      </button>
    </div>
  );
}
