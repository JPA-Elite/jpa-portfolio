"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface BootstrapModalInstance {
  show: () => void;
  hide: () => void;
}

declare global {
  interface Window {
    openAdminImagePreview?: (url: string, title?: string) => void;
    bootstrap?: {
      Modal: {
        getInstance: (element: Element) => BootstrapModalInstance | null;
        getOrCreateInstance: (element: Element) => BootstrapModalInstance;
      };
    };
  }
}

export function AdminImagePreviewModal() {
  const modalRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("Image Preview");
  const [openToken, setOpenToken] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    window.openAdminImagePreview = (nextUrl, nextTitle = "Image Preview") => {
      setUrl(nextUrl || "");
      setTitle(nextTitle || "Image Preview");
      setFullscreen(false);
      setOpenToken((value) => value + 1);
    };
  }, []);

  useEffect(() => {
    if (openToken === 0) return;
    const modal = modalRef.current;
    if (!modal) return;
    window.bootstrap?.Modal.getOrCreateInstance(modal).show();
  }, [openToken]);

  const toggleFullscreen = useCallback(() => {
    setFullscreen((value) => !value);
  }, []);

  return (
    <div
      ref={modalRef}
      className="modal fade"
      id="adminImagePreviewModal"
      tabIndex={-1}
      aria-hidden="true"
    >
      <div
        ref={dialogRef}
        className={
          fullscreen
            ? "modal-dialog modal-dialog-centered modal-xl modal-fullscreen-sm-down modal-fullscreen"
            : "modal-dialog modal-dialog-centered modal-xl modal-fullscreen-sm-down"
        }
      >
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title me-auto" id="adminImagePreviewTitle">
              {title}
            </h5>
            <div className="d-flex align-items-center gap-1">
              <button
                type="button"
                className="btn p-1 preview-header-btn"
                id="adminImageMaximizeBtn"
                aria-label={fullscreen ? "Restore" : "Maximize"}
                title={fullscreen ? "Restore" : "Maximize"}
                onClick={toggleFullscreen}
              >
                <i
                  className={fullscreen ? "bi bi-fullscreen-exit" : "bi bi-arrows-fullscreen"}
                />
              </button>
              <button
                type="button"
                className="btn p-1 preview-header-btn"
                data-bs-dismiss="modal"
                aria-label="Close"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          </div>
          <div className="modal-body d-flex justify-content-center align-items-center">
            <img
              id="adminImagePreviewSource"
              className="img-fluid rounded shadow"
              src={url || undefined}
              alt={title}
              style={{
                maxWidth: "100%",
                maxHeight: fullscreen ? "100vh" : "80vh",
                objectFit: "contain",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
