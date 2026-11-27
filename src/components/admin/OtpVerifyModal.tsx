"use client";

import { useEffect } from "react";

export const ADMIN_OTP_GATE_EVENT = "admin-otp-gate";

export function OtpVerifyModal({
  show,
  otp_length,
}: {
  show: boolean;
  otp_length: number;
}) {
  useEffect(() => {
    if (!show) {
      return;
    }
    document.dispatchEvent(new Event(ADMIN_OTP_GATE_EVENT));
  }, [show]);

  return (
    <div
      className="modal fade otp-verify-modal"
      id="otpVerifyModal"
      tabIndex={-1}
      role="dialog"
      aria-labelledby="otpVerifyModalLabel"
      aria-hidden="true"
      data-show-face-modal={show ? "1" : "0"}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered" role="document">
        <div className="modal-content otp-verify-modal__content" style={{ borderRadius: "0.5rem" }}>
          <div className="modal-header otp-verify-modal__header">
            <div className="d-flex align-items-center gap-2">
              <div className="otp-verify-modal__badge" aria-hidden="true">
                <i className="fas fa-envelope" />
              </div>
              <h5 className="modal-title m-0" id="otpVerifyModalLabel">
                Email OTP Verification
              </h5>
            </div>
            <button
              type="button"
              className="close otp-verify-modal__close"
              data-dismiss="modal"
              aria-label="Close"
            >
              <span aria-hidden="true">&times;</span>
            </button>
          </div>

          <div className="modal-body otp-verify-modal__body">
            <div
              id="otpModalStatus"
              className="alert alert-info mb-3 otp-verify-modal__status"
              role="alert"
            >
              Loading OTP flow...
            </div>

            <div className="otp-verify-modal__callout mb-3">
              <div className="otp-verify-modal__callout-title">Authorized Email</div>
              <div id="otpSavedEmail" className="otp-verify-modal__callout-value">
                OTP will be sent to the authorized email
              </div>
            </div>

            <div className="row g-3">
              <div className="col-12">
                <div className="d-grid gap-2">
                  <button
                    id="sendOtpBtn"
                    type="button"
                    className="btn otp-verify-modal__btn otp-verify-modal__btn--send btn-outline-primary btn-lg"
                    disabled
                  >
                    <i className="fas fa-paper-plane mr-2" />
                    Send OTP
                  </button>
                </div>
              </div>

              <div className="col-12">
                <label htmlFor="otpCodeInput" className="form-label font-weight-bold">
                  OTP code
                </label>
                <input
                  id="otpCodeInput"
                  type="text"
                  inputMode="numeric"
                  className="form-control otp-verify-modal__input"
                  placeholder={`${otp_length}-digit code`}
                  disabled
                />
              </div>

              <div className="col-12">
                <div className="d-grid gap-2">
                  <button
                    id="verifyOtpBtn"
                    type="button"
                    className="btn otp-verify-modal__btn otp-verify-modal__btn--verify btn-success btn-lg"
                    disabled
                  >
                    <i className="fas fa-check-circle mr-2" />
                    Verify OTP
                  </button>
                </div>
                <div className="mt-2 text-muted">
                  OTP expires quickly. Please make sure you can access the email inbox.
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer otp-verify-modal__footer">
            <button type="button" className="btn btn-outline-secondary" data-dismiss="modal">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
