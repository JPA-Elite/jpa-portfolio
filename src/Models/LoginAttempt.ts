import { stringId } from "@/utils/mongo";

export class LoginAttempt {
  _id: unknown;
  attempts: unknown;
  lockout_until: unknown;
  device: unknown;

  constructor(params: {
    attempts?: unknown;
    lockout_until?: unknown;
    device?: unknown;
    _id?: unknown;
  }) {
    this._id = params._id ?? null;
    this.attempts = params.attempts ?? null;
    this.lockout_until = params.lockout_until ?? null;
    this.device = params.device ?? null;
  }

  to_dict(): Record<string, unknown> {
    const data: Record<string, unknown> = {
      attempts: this.attempts,
      lockout_until: this.lockout_until,
      device: this.device,
    };

    if (this._id !== null && this._id !== undefined) {
      data._id = stringId(this._id);
    }

    return data;
  }

  static from_dict(data: Record<string, any> | null | undefined): LoginAttempt {
    const source = data ?? {};
    return new LoginAttempt({
      _id: source._id,
      attempts: source.attempts,
      lockout_until: source.lockout_until,
      device: source.device,
    });
  }
}
