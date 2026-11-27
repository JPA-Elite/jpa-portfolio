export type FaceBackend = {
  available: boolean;
  decode_image(image_b64: string): Promise<Uint8Array>;
  detect_and_crop_face(image: Uint8Array): Promise<Uint8Array>;
  normalize_face(face_gray_160: Uint8Array): Promise<Uint8Array>;
  encode_crop_to_b64(face_gray_160: Uint8Array): Promise<string>;
  l1_distance(a_gray_160: Uint8Array, b_gray_160: Uint8Array): Promise<number>;
  b64_png_to_gray_160(face_crop_b64: string): Promise<Uint8Array>;
};

export class FaceBackendUnavailableError extends Error {
  constructor() {
    super(
      "Face recognition backend is not configured. Install an image processing backend to enable face registration and verification.",
    );
    this.name = "FaceBackendUnavailableError";
  }
}

class UnavailableFaceBackend implements FaceBackend {
  readonly available = false;

  async decode_image(_image_b64: string): Promise<Uint8Array> {
    throw new FaceBackendUnavailableError();
  }

  async detect_and_crop_face(_image: Uint8Array): Promise<Uint8Array> {
    throw new FaceBackendUnavailableError();
  }

  async normalize_face(_face_gray_160: Uint8Array): Promise<Uint8Array> {
    throw new FaceBackendUnavailableError();
  }

  async encode_crop_to_b64(_face_gray_160: Uint8Array): Promise<string> {
    throw new FaceBackendUnavailableError();
  }

  async l1_distance(_a_gray_160: Uint8Array, _b_gray_160: Uint8Array): Promise<number> {
    throw new FaceBackendUnavailableError();
  }

  async b64_png_to_gray_160(_face_crop_b64: string): Promise<Uint8Array> {
    throw new FaceBackendUnavailableError();
  }
}

let _backend: FaceBackend = new UnavailableFaceBackend();

export function configure_face_backend(backend: FaceBackend): void {
  _backend = backend;
}

export function face_backend(): FaceBackend {
  return _backend;
}

export const FACE_THRESHOLD_L1 = 22.0;
export const FACE_SIZE = 160;
