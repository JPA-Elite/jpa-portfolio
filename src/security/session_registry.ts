import { MongoCollections } from "@/constants/db_collections";
import { getCollection } from "@/lib/mongodb";
import { SESSION_MAX_AGE_SECONDS } from "@/security/jwt";
import { revoke_session_token } from "@/security/session_revocation";

export type AdminSessionDocument = {
  jti: string;
  user_id: string;
  username: string;
  ip: string;
  user_agent: string;
  created_at: Date;
  last_seen_at: Date;
  expires_at: Date;
};

export type RegisterSessionInput = {
  jti: string;
  user_id: string;
  username: string;
  ip: string;
  user_agent: string;
  expires_at: number | null;
};

let index_promise: Promise<unknown> | null = null;

async function session_collection() {
  const collection = await getCollection<AdminSessionDocument>(
    MongoCollections.ADMIN_SESSIONS,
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

export async function register_session(input: RegisterSessionInput): Promise<boolean> {
  if (!input.jti || !input.user_id) {
    return false;
  }

  try {
    const collection = await session_collection();
    const now = new Date();
    const expires_at = input.expires_at
      ? new Date(input.expires_at * 1000)
      : new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

    await collection.updateOne(
      { jti: input.jti },
      {
        $set: {
          user_id: input.user_id,
          username: input.username,
          ip: input.ip,
          user_agent: input.user_agent,
          last_seen_at: now,
          expires_at,
        },
        $setOnInsert: {
          jti: input.jti,
          created_at: now,
        },
      },
      { upsert: true },
    );
    return true;
  } catch {
    return false;
  }
}

export async function list_active_sessions(user_id: string): Promise<AdminSessionDocument[]> {
  if (!user_id) {
    return [];
  }

  try {
    const collection = await session_collection();
    return await collection
      .find({ user_id, expires_at: { $gt: new Date() } })
      .sort({ created_at: -1 })
      .toArray();
  } catch {
    return [];
  }
}

export async function revoke_registered_session(
  jti: string,
  user_id: string,
): Promise<boolean> {
  if (!jti || !user_id) {
    return false;
  }

  try {
    const collection = await session_collection();
    const record = await collection.findOne({ jti, user_id });
    if (!record) {
      return false;
    }

    const expires_at_seconds = Math.floor(new Date(record.expires_at).getTime() / 1000);
    await revoke_session_token(jti, expires_at_seconds);
    await collection.deleteOne({ jti, user_id });
    return true;
  } catch {
    return false;
  }
}
