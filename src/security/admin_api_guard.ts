import { ADMIN_API_RATE_LIMIT_ERROR } from "@/constants/messages";
import { MongoCollections } from "@/constants/db_collections";
import { HTTPStatus, envInt } from "@/core/configurations";
import { ok_error_response } from "@/core/responses";
import { getCollection } from "@/lib/mongodb";

export const ADMIN_API_RATE_LIMIT_PREFIX = "admin_api_rate:";

type RateLimitDocument = {
  key: string;
  count: number;
  expires_at: Date;
};

let index_promise: Promise<unknown> | null = null;

async function rate_limit_collection() {
  const collection = await getCollection<RateLimitDocument>(MongoCollections.RATE_LIMITS);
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

export function admin_api_rate_limit_max(): number {
  return Math.max(1, envInt("ADMIN_API_RATE_LIMIT", 120));
}

export function admin_api_rate_limit_window(): number {
  return Math.max(1, envInt("ADMIN_API_RATE_WINDOW_SECONDS", 60));
}

export async function enforce_admin_api_rate_limit(
  identity: string,
): Promise<Response | null> {
  const window_seconds = admin_api_rate_limit_window();
  const now_seconds = Math.floor(Date.now() / 1000);
  const window_id = Math.floor(now_seconds / window_seconds);
  const key = `${ADMIN_API_RATE_LIMIT_PREFIX}${identity}:${window_id}`;

  try {
    const collection = await rate_limit_collection();
    const record = await collection.findOneAndUpdate(
      { key },
      {
        $inc: { count: 1 },
        $setOnInsert: {
          key,
          expires_at: new Date((window_id + 1) * window_seconds * 1000 + 5000),
        },
      },
      { upsert: true, returnDocument: "after" },
    );
    const count = Number(record?.count ?? 1);

    if (count > admin_api_rate_limit_max()) {
      const retry_after_seconds = window_seconds - (now_seconds % window_seconds);
      const response = ok_error_response(
        ADMIN_API_RATE_LIMIT_ERROR,
        HTTPStatus.TOO_MANY_REQUESTS,
        { retry_after_seconds },
      );
      response.headers.set("Retry-After", String(retry_after_seconds));
      return response;
    }
  } catch {
    return null;
  }

  return null;
}
