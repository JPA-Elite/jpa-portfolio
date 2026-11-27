import { MongoClient, Db, Collection, Document } from "mongodb";

type CachedClient = {
  client: MongoClient;
  db: Db;
};

const sharedClients = new Map<string, CachedClient>();

let connectPromise: Promise<CachedClient> | null = null;

function connectionKey(): string {
  const uri = process.env.MONGO_URI ?? "";
  const dbName = process.env.MONGO_DB ?? "";
  return `${uri}||${dbName}`;
}

async function connect(): Promise<CachedClient> {
  const uri = process.env.MONGO_URI;
  const dbName = process.env.MONGO_DB;

  if (!uri) {
    throw new Error("MONGO_URI is not configured");
  }
  if (!dbName) {
    throw new Error("MONGO_DB is not configured");
  }

  const key = connectionKey();
  const existing = sharedClients.get(key);
  if (existing) {
    return existing;
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 20,
    minPoolSize: 1,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 3000,
    socketTimeoutMS: 10000,
    retryWrites: true,
  });

  await client.connect();
  const cached: CachedClient = { client, db: client.db(dbName) };
  sharedClients.set(key, cached);
  return cached;
}

export async function getDatabase(): Promise<Db> {
  if (!connectPromise) {
    connectPromise = connect().catch((error) => {
      connectPromise = null;
      throw error;
    });
  }
  const cached = await connectPromise;
  return cached.db;
}

export async function getCollection<T extends Document = Document>(
  collectionName: string,
): Promise<Collection<T>> {
  const db = await getDatabase();
  return db.collection<T>(collectionName);
}

export async function closeDatabase(): Promise<void> {
  for (const cached of sharedClients.values()) {
    await cached.client.close();
  }
  sharedClients.clear();
  connectPromise = null;
}
