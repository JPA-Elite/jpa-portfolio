import { MongoCollections } from "@/constants/db_collections";
import { getCollection } from "@/lib/mongodb";
import { SESSION_MAX_AGE_SECONDS } from "@/security/jwt";

const JTI_TYPE = "jti";
const USER_TYPE = "user";
const CUTOFF_RETENTION_SECONDS = SESSION_MAX_AGE_SECONDS + 60 * 60 * 24;

type RevocationDocument = Record<string, any>;

let index_promise: Promise<unknown> | null = null;

async function revocation_collection() {
  const collection = await getCollection<RevocationDocument>(
    MongoCollections.REVOKED_SESSIONS,
  );
  if (!index_promise) {
    index_promise = collection
      .createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 })
      .catch(() => {
        index_promise = null;
        return null;
      });
  }
  await index_promise;
  return collection;
}

function _now_seconds(): number {
  return Math.floor(Date.now() / 1000);
}

export async function revoke_session_token(
  jti: string | null,
  expires_at: number | null,
): Promise<boolean> {
  if (!jti) {
    return false;
  }

  try {
    const collection = await revocation_collection();
    const expires_at_seconds = expires_at ?? _now_seconds() + SESSION_MAX_AGE_SECONDS;
    await collection.updateOne(
      { type: JTI_TYPE, jti },
      {
        $set: {
          type: JTI_TYPE,
          jti,
          expires_at: new Date(expires_at_seconds * 1000),
        },
      },
      { upsert: true },
    );
    return true;
  } catch {
    return false;
  }
}

export async function is_session_token_revoked(jti: string | null): Promise<boolean> {
  if (!jti) {
    return false;
  }

  try {
    const collection = await revocation_collection();
    const record = await collection.findOne({ type: JTI_TYPE, jti });
    return Boolean(record);
  } catch {
    return false;
  }
}

export async function revoke_user_sessions(user_id: string): Promise<boolean> {
  if (!user_id) {
    return false;
  }

  try {
    const collection = await revocation_collection();
    const cutoff = _now_seconds();
    await collection.updateOne(
      { type: USER_TYPE, user_id },
      {
        $max: { cutoff },
        $set: {
          type: USER_TYPE,
          user_id,
          expires_at: new Date((cutoff + CUTOFF_RETENTION_SECONDS) * 1000),
        },
      },
      { upsert: true },
    );
    return true;
  } catch {
    return false;
  }
}

export async function session_issued_before_cutoff(
  user_id: string,
  issued_at: number,
): Promise<boolean> {
  if (!user_id) {
    return false;
  }

  try {
    const collection = await revocation_collection();
    const record = await collection.findOne({ type: USER_TYPE, user_id });
    const cutoff = Number(record?.cutoff ?? 0);
    return Number.isFinite(cutoff) && cutoff > issued_at;
  } catch {
    return false;
  }
}
