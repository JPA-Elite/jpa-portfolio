"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type StatusType = "info" | "success" | "danger";

interface StatusState {
  message: string;
  type: StatusType;
}

interface FaceResponse {
  ok?: boolean;
  message?: string;
}

declare global {
  interface Window {
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
  }
}

const FRAME_COUNT = 5;
const FRAME_INTERVAL_MS = 150;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function read_face_response(response: Response): Promise<FaceResponse | null> {
  return (await response.json().catch(() => null)) as FaceResponse | null;
}

export function FaceRecognitionPanel() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<StatusState>({
    message: "Loading camera... Please allow camera permission.",
    type: "info",
  });
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    setStatus({ message: "Starting camera...", type: "info" });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = mediaStream;
        if (videoRef.current) videoRef.current.srcObject = mediaStream;
        mediaStream.getVideoTracks().forEach((track) => {
          track.enabled = true;
        });
        setCameraReady(true);
        setStatus({ message: "Camera ready. Register your face, then verify.", type: "success" });
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        setStatus({ message: `Camera error: ${message}`, type: "danger" });
        setCameraReady(false);
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const captureFrame = useCallback((): string => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) throw new Error("Camera not ready.");
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) throw new Error("Camera not ready.");

    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Camera not ready.");
    context.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.85);
  }, []);

  const captureFrames = useCallback(async (): Promise<string[]> => {
    const frames: string[] = [];
    for (let index = 0; index < FRAME_COUNT; index += 1) {
      frames.push(captureFrame());
      if (index < FRAME_COUNT - 1) await sleep(FRAME_INTERVAL_MS);
    }
    return frames;
  }, [captureFrame]);

  const postFace = useCallback(
    async (action: "register" | "verify"): Promise<FaceResponse> => {
      const frames = await captureFrames();
      const response = await fetch(`/admin/api/face/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_b64_list: frames }),
      });
      const data = await read_face_response(response);
      const fallback =
        action === "register" ? "Failed to register face." : "Failed to verify face.";
      if (!response.ok || data?.ok !== true) {
        throw new Error(data?.message || fallback);
      }
      return data;
    },
    [captureFrames]
  );

  const registerFace = useCallback(async () => {
    setBusy(true);
    try {
      setStatus({ message: "Registering face... Please stay still.", type: "info" });
      const payload = await postFace("register");
      const message = payload.message || "Face registered successfully.";
      setStatus({ message, type: "success" });
      window.notify(message, "success");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to register face.";
      setStatus({ message, type: "danger" });
      window.notify(message, "error");
    } finally {
      setBusy(false);
    }
  }, [postFace]);

  const verifyFace = useCallback(async () => {
    setBusy(true);
    try {
      setStatus({ message: "Verifying face... Please stay still.", type: "info" });
      const payload = await postFace("verify");
      setStatus({ message: payload.message || "Face verified. Unlocking...", type: "success" });
      window.location.href = "/admin/dashboard";
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to verify face.";
      setStatus({ message, type: "danger" });
      window.notify(message, "error");
      setBusy(false);
    }
  }, [postFace]);

  const actionsDisabled = !cameraReady || busy;

  return (
    <div className="app-content">
      <div className="container-fluid">
        <div className="row justify-content-center">
          <div className="col-lg-8 col-md-10">
            <div className="card shadow-sm mb-4">
              <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                <h3 className="card-title mb-0">Register / Verify Admin Face</h3>
                <span className="badge text-bg-primary">Required</span>
              </div>

              <div className="card-body">
                <p className="mb-3">
                  Register your face once, then verify it to unlock the rest of the admin panel.
                </p>

                <div id="faceStatus" className={`alert alert-${status.type} mb-3`} role="alert">
                  {status.message}
                </div>

                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="border rounded-3 p-3 h-100">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <i className="bi bi-camera-video" style={{ fontSize: "1.4rem" }} />
                        <h5 className="mb-0">Camera</h5>
                      </div>

                      <video
                        ref={videoRef}
                        id="faceVideo"
                        className="w-100 rounded-3 border"
                        playsInline
                        autoPlay
                        muted
                        style={{ aspectRatio: "4/3", objectFit: "cover", background: "#000" }}
                      />

                      <canvas ref={canvasRef} id="faceCanvas" className="d-none" />

                      <div className="text-muted mt-2">Center your face in the frame.</div>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <div className="border rounded-3 p-3 h-100">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <i className="bi bi-shield-check" style={{ fontSize: "1.4rem" }} />
                        <h5 className="mb-0">Actions</h5>
                      </div>

                      <div className="d-grid gap-2">
                        <button
                          id="registerBtn"
                          type="button"
                          className="btn btn-outline-primary btn-lg"
                          disabled={actionsDisabled}
                          onClick={registerFace}
                        >
                          <i className="bi bi-person-plus me-2" />
                          Register Face
                        </button>

                        <button
                          id="verifyBtn"
                          type="button"
                          className="btn btn-success btn-lg"
                          disabled={actionsDisabled}
                          onClick={verifyFace}
                        >
                          <i className="bi bi-shield-lock me-2" />
                          Verify Face
                        </button>
                      </div>

                      <div className="mt-3 text-muted">
                        Server-side OpenCV face detection + a stored face hash.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
