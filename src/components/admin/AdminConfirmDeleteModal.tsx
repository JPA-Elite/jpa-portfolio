"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ConfirmHandler = () => void | Promise<void>;

interface BootstrapModalInstance {
  show: () => void;
  hide: () => void;
}

declare global {
  interface Window {
    showDeleteConfirm: (title: string, body: string, onConfirm: ConfirmHandler) => void;
    confirmDelete: (body: string, onConfirm: ConfirmHandler) => void;
    bootstrap?: {
      Modal: {
        getInstance: (element: Element) => BootstrapModalInstance | null;
        getOrCreateInstance: (element: Element) => BootstrapModalInstance;
      };
    };
  }
}

export function AdminConfirmDeleteModal() {
  const modalRef = useRef<HTMLDivElement>(null);
  const handlerRef = useRef<ConfirmHandler | null>(null);
  const [title, setTitle] = useState("Delete Record");
  const [body, setBody] = useState("Are you sure you want to delete this record?");
  const [openToken, setOpenToken] = useState(0);
  const [busy, setBusy] = useState(false);

  const show = useCallback((nextTitle: string, nextBody: string, handler: ConfirmHandler) => {
    handlerRef.current = handler;
    setTitle(nextTitle || "Delete Record");
    setBody(nextBody || "Are you sure you want to delete this record?");
    setBusy(false);
    setOpenToken((value) => value + 1);
  }, []);

  useEffect(() => {
    window.showDeleteConfirm = show;
    window.confirmDelete = (nextBody, onConfirm) => show("Delete Record", nextBody, onConfirm);
  }, [show]);

  useEffect(() => {
    if (openToken === 0) return;
    const modal = modalRef.current;
    if (!modal) return;
    window.bootstrap?.Modal.getOrCreateInstance(modal).show();
  }, [openToken]);

  const hide = useCallback(() => {
    const modal = modalRef.current;
    if (!modal) return;
    let attempts = 0;
    const attempt = () => {
      const instance = window.bootstrap?.Modal.getInstance(modal);
      if (!instance) return;
      instance.hide();
      if (modal.classList.contains("show") && attempts < 20) {
        attempts += 1;
        window.setTimeout(attempt, 50);
      }
    };
    attempt();
  }, []);

  const confirm = useCallback(async () => {
    const handler = handlerRef.current;
    setBusy(true);
    try {
      await handler?.();
    } finally {
      handlerRef.current = null;
      setBusy(false);
      hide();
    }
  }, [hide]);

  return (
    <div
      ref={modalRef}
      className="modal fade"
      id="deleteConfirmModal"
      tabIndex={-1}
      aria-labelledby="deleteConfirmModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title" id="deleteConfirmModalLabel">
              {title}
            </h5>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close" />
          </div>
          <div
            className="modal-body"
            id="deleteConfirmModalBody"
            dangerouslySetInnerHTML={{ __html: body }}
          />
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal" onClick={hide}>
              Cancel
            </button>
            <button
              type="button"
              id="confirmDeleteBtn"
              className="btn btn-danger"
              disabled={busy}
              onClick={confirm}
            >
              {busy ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" /> Deleting...
                </>
              ) : (
                "Delete"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
