"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface BootstrapModalInstance {
  show: () => void;
  hide: () => void;
}

declare global {
  interface Window {
    playVideoPreview?: (url: string) => void;
    bootstrap?: {
      Modal: {
        getInstance: (element: Element) => BootstrapModalInstance | null;
        getOrCreateInstance: (element: Element) => BootstrapModalInstance;
      };
    };
  }
}

export function AdminVideoPreviewModal() {
  const modalRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState("");
  const [openToken, setOpenToken] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    window.playVideoPreview = (nextUrl) => {
      setUrl(nextUrl);
      setFullscreen(false);
      setOpenToken((value) => value + 1);
    };
  }, []);

  useEffect(() => {
    if (openToken === 0) return;
    const modal = modalRef.current;
    const video = videoRef.current;
    if (!modal) return;
    window.bootstrap?.Modal.getOrCreateInstance(modal).show();
    if (!video) return;
    video.load();
    const timer = setTimeout(() => {
      video.play().catch((error: unknown) => {
        console.warn("Autoplay blocked by browser:", error);
      });
    }, 150);
    return () => clearTimeout(timer);
  }, [openToken]);

  useEffect(() => {
    const modal = modalRef.current;
    if (!modal) return;
    const stop = () => {
      const video = videoRef.current;
      if (!video) return;
      video.pause();
      video.currentTime = 0;
    };
    modal.addEventListener("hidden.bs.modal", stop);
    return () => modal.removeEventListener("hidden.bs.modal", stop);
  }, []);

  const toggleFullscreen = useCallback(() => {
    setFullscreen((value) => !value);
  }, []);

  return (
    <div ref={modalRef} className="modal fade" id="videoPreviewModal" tabIndex={-1} aria-hidden="true">
      <div
        id="videoPreviewDialog"
        className={
          fullscreen
            ? "modal-dialog modal-dialog-centered modal-xl modal-fullscreen-sm-down modal-fullscreen"
            : "modal-dialog modal-dialog-centered modal-xl modal-fullscreen-sm-down"
        }
      >
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title me-auto">Video Preview</h5>
            <div className="d-flex align-items-center gap-1">
              <button
                type="button"
                className="btn p-1 preview-header-btn"
                id="videoMaximizeBtn"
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
          <div className="modal-body text-center">
            <video
              ref={videoRef}
              id="previewPlayer"
              className="w-100"
              controls
              preload="auto"
              style={{ maxHeight: fullscreen ? "100vh" : "70vh" }}
            >
              <source id="previewSource" src={url || undefined} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          </div>
        </div>
      </div>
    </div>
  );
}
