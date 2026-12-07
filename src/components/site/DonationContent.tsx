"use client";

import { useEffect, useState } from "react";
import { SITE_AUTHOR_FULL } from "@/constants/site";

const PAYMENT_PANELS = [
  {
    id: "gcash",
    label: "GCash",
    icon: "cash-outline",
    image: "gcash_qr.jpg",
    info_icon: "wallet-outline",
    info_value: "DWQM4TK3JDO0AS2Q3",
  },
  {
    id: "paymaya",
    label: "PayMaya",
    icon: "card-outline",
    image: "paymaya_qr.jpg",
    info_icon: "phone-portrait-outline",
    info_value: "639319127640",
  },
  {
    id: "maribank",
    label: "MariBank",
    icon: "wallet-outline",
    image: "maribank_qr.jpg",
    info_icon: "phone-portrait-outline",
    info_value: "19681554191",
  },
  {
    id: "tonik",
    label: "Tonik Bank",
    icon: "trending-up-outline",
    image: "tonikbank_qr.jpg",
    info_icon: "phone-portrait-outline",
    info_value: "6083215190005",
  },
  {
    id: "ownbank",
    label: "OwnBank",
    icon: "business-outline",
    image: "ownbank_qr.jpg",
    info_icon: "phone-portrait-outline",
    info_value: "2024091400000976",
  },
];

export function DonationContent({
  header,
  message,
}: {
  header: string;
  message: string;
}) {
  const [active_tab, set_active_tab] = useState(PAYMENT_PANELS[0].id);
  const [qr_src, set_qr_src] = useState<string | null>(null);

  useEffect(() => {
    document.body.style.overflow = qr_src ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [qr_src]);

  return (
    <>
      <section id="donation" suppressHydrationWarning>
        <div className="donation-header">
          <div className="donation-icon">
            <ion-icon name="heart-outline" />
          </div>
          <h1>{header}</h1>
          <p>{message}</p>
        </div>

        <div className="payment-tabs">
          {PAYMENT_PANELS.map((panel) => (
            <button
              key={panel.id}
              type="button"
              className={panel.id === active_tab ? "payment-tab active" : "payment-tab"}
              data-tab={panel.id}
              onClick={() => set_active_tab(panel.id)}
            >
              <span className="payment-tab-icon">
                <ion-icon name={panel.icon} />
              </span>
              <span className="payment-tab-label">{panel.label}</span>
            </button>
          ))}
        </div>

        <div className="payment-panels">
          {PAYMENT_PANELS.map((panel) => (
            <div
              key={panel.id}
              className={panel.id === active_tab ? "payment-panel active" : "payment-panel"}
              id={`panel-${panel.id}`}
            >
              <div className="panel-header">
                <h3>{panel.label}</h3>
                <span className="panel-badge">QR Code</span>
              </div>
              <div className="panel-body">
                <div
                  className="qr-container"
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    set_qr_src(`/static/images/${panel.image}`)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      set_qr_src(`/static/images/${panel.image}`);
                    }
                  }}
                >
                  <img
                    src={`/static/images/${panel.image}`}
                    alt={`${panel.label} QR Code`}
                    className="qr-image"
                  />
                  <div className="qr-overlay">
                    <ion-icon name="expand-outline" />
                  </div>
                </div>
                <div className="payment-info">
                  <div className="info-item">
                    <ion-icon name="person-outline" />
                    <span>{SITE_AUTHOR_FULL}</span>
                  </div>
                  <div className="info-item">
                    <ion-icon name={panel.info_icon} />
                    <span>{panel.info_value}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div
        id="qrModal"
        className={qr_src ? "qr-modal open" : "qr-modal"}
        onClick={(event) => {
          if (event.target === event.currentTarget) set_qr_src(null);
        }}
      >
        <div className="qr-modal-content">
          <button type="button" className="qr-modal-close" onClick={() => set_qr_src(null)}>
            <ion-icon name="close-outline" />
          </button>
          <img id="qrModalImage" src={qr_src ?? ""} alt="QR Code Preview" />
        </div>
      </div>
    </>
  );
}
