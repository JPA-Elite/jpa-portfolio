import { SitePage } from "@/components/site/SitePage";
import { Clickable } from "@/components/site/Clickable";
import { get_page_context } from "@/lib/page-context";
import { record_page_visit } from "@/lib/visit-tracking";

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

const INLINE = `function switchPaymentTab(tabId) {
  document.querySelectorAll('.payment-tab').forEach(function(t){t.classList.remove('active');});
  document.querySelectorAll('.payment-panel').forEach(function(p){p.classList.remove('active');});
  var tab=document.querySelector('.payment-tab[data-tab="'+tabId+'"]');
  if(tab){tab.classList.add('active');}
  var panel=document.getElementById('panel-'+tabId);
  if(panel){panel.classList.add('active');}
}
function openQrModal(src) {
  var modal=document.getElementById('qrModal');
  var img=document.getElementById('qrModalImage');
  if(!modal||!img)return;
  img.src=src;
  modal.classList.add('open');
  document.body.style.overflow='hidden';
}
function closeQrModal(event) {
  if (event && event.target !== event.currentTarget) return;
  var modal=document.getElementById('qrModal');
  if(!modal)return;
  modal.classList.remove('open');
  document.body.style.overflow='';
}`;

export default async function DonationPage() {
  record_page_visit("/donation");
  const ctx = await get_page_context("/donation", "pages.donation");

  return (
    <SitePage
      page_key="donation"
      pathname="/donation"
      site={ctx.site}
      locale={ctx.locale}
      t={ctx.t}
      seo={ctx.seo}
      inline={INLINE}
    >
      <section id="donation" suppressHydrationWarning>
        <div className="donation-header">
          <div className="donation-icon">
            <ion-icon name="heart-outline" />
          </div>
          <h2>{ctx.t("donation_header")}</h2>
          <p>{ctx.t("donation_message")}</p>
        </div>

        <div className="payment-tabs">
          {PAYMENT_PANELS.map((panel, index) => (
            <Clickable
              key={panel.id}
              type="button"
              className={`payment-tab${index === 0 ? " active" : ""}`}
              data-tab={panel.id}
              code={`switchPaymentTab(${JSON.stringify(panel.id)})`}
            >
              <span className="payment-tab-icon">
                <ion-icon name={panel.icon} />
              </span>
              <span className="payment-tab-label">{panel.label}</span>
            </Clickable>
          ))}
        </div>

        <div className="payment-panels">
          {PAYMENT_PANELS.map((panel, index) => (
            <div
              key={panel.id}
              className={`payment-panel${index === 0 ? " active" : ""}`}
              id={`panel-${panel.id}`}
            >
              <div className="panel-header">
                <h3>{panel.label}</h3>
                <span className="panel-badge">QR Code</span>
              </div>
              <div className="panel-body">
                <Clickable
                  as="div"
                  className="qr-container"
                  code="openQrModal(this.querySelector('.qr-image').src)"
                >
                  <img
                    src={`/static/images/${panel.image}`}
                    alt={`${panel.label} QR Code`}
                    className="qr-image"
                  />
                  <div className="qr-overlay">
                    <ion-icon name="expand-outline" />
                  </div>
                </Clickable>
                <div className="payment-info">
                  <div className="info-item">
                    <ion-icon name="person-outline" />
                    <span>Joshua P. Algadipe</span>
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

      <Clickable as="div" id="qrModal" className="qr-modal" code="closeQrModal(event)">
        <div className="qr-modal-content">
          <Clickable type="button" className="qr-modal-close" code="closeQrModal()">
            <ion-icon name="close-outline" />
          </Clickable>
          <img id="qrModalImage" alt="QR Code Preview" />
        </div>
      </Clickable>
    </SitePage>
  );
}
