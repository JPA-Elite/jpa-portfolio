import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MongoClient, type Db, type Document } from "mongodb";

function load_env(file_name: string): void {
  if (!fs.existsSync(file_name)) {
    return;
  }
  for (const line of fs.readFileSync(file_name, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const separator = trimmed.indexOf("=");
    if (separator === -1) {
      continue;
    }
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

load_env(".env.local");
load_env(".env");

const COLLECTIONS: Record<string, string> = {
  "gallery.json": "gallery",
  "music.json": "music",
  "vlog.json": "video",
  "project.json": "project",
};

const USERS_COLLECTION = "users";

function password_hash(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.pbkdf2Sync(password, salt, 600000, 32, "sha256").toString("hex");
  return `pbkdf2:sha256:600000$${salt}$${derived}`;
}

function parse_args(argv: string[]): { name: string | undefined; reset: boolean } {
  const args = argv.slice(2);
  const reset = args.includes("--reset");
  const name = args.find((arg: string) => !arg.startsWith("-"));
  return { name, reset };
}

async function migrate_json_data(
  db: Db,
  file_name: string,
  collection_name: string,
  reset: boolean,
): Promise<void> {
  const file_path = path.resolve("public", "static", "json", file_name);
  const payload: unknown = JSON.parse(fs.readFileSync(file_path, "utf-8"));
  if (!Array.isArray(payload)) {
    throw new Error(`${file_name} must contain a list of objects`);
  }

  const documents = (payload as Document[]).sort(
    (a, b) => Number(a.id ?? 0) - Number(b.id ?? 0),
  );
  const collection = db.collection(collection_name);

  if (reset) {
    await collection.deleteMany({});
    console.log("Reset mode enabled: old documents deleted.");
  }

  const result = await collection.insertMany(documents);
  console.log(
    `Inserted ${result.insertedCount} documents into '${collection_name}' (sorted ascending by id).`,
  );
}

async function migrate_admin_creds(
  db: Db,
  username: string,
  password: string,
  reset: boolean,
): Promise<void> {
  const collection = db.collection(USERS_COLLECTION);

  if (reset) {
    await collection.deleteMany({ role: "admin" });
    console.log("Reset mode enabled: old admin accounts deleted.");
  }

  const existing = await collection.findOne({ username });
  if (existing) {
    console.log(`User '${username}' already exists in database. Skipping insert.`);
    return;
  }

  const result = await collection.insertOne({
    username,
    password: password_hash(password),
    role: "admin",
  });
  console.log(`Inserted admin user '${username}' with ID ${result.insertedId}`);
}

async function main() {
  const { name, reset } = parse_args(process.argv);
  if (!name) {
    console.error(`Unknown migration. Choose from ${Object.keys(COLLECTIONS).join(", ")}, 'users' or 'all'.`);
    process.exitCode = 1;
    return;
  }
  if (name !== "all" && name !== "users" && !(name in COLLECTIONS)) {
    console.error(`Unknown migration: ${name}. Choose from ${Object.keys(COLLECTIONS).join(", ")}, 'users' or 'all'.`);
    process.exitCode = 1;
    return;
  }

  const uri = process.env.MONGO_URI;
  const db_name = process.env.MONGO_DB;
  if (!uri || !db_name) {
    console.error("MONGO_URI and MONGO_DB must be configured (see .env.example).");
    process.exitCode = 1;
    return;
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(db_name);

    if (name === "all") {
      for (const [file_name, collection_name] of Object.entries(COLLECTIONS)) {
        await migrate_json_data(db, file_name, collection_name, reset);
        console.log(`Migrated ${file_name} into '${collection_name}'`);
      }
      await migrate_admin_creds(
        db,
        process.env.ADMIN_USERNAME ?? "admin",
        process.env.ADMIN_PASSWORD ?? "password",
        reset,
      );
      console.log("All migrations completed.");
    } else if (name === "users") {
      await migrate_admin_creds(
        db,
        process.env.ADMIN_USERNAME ?? "admin",
        process.env.ADMIN_PASSWORD ?? "password",
        reset,
      );
    } else {
      await migrate_json_data(db, name, COLLECTIONS[name], reset);
      console.log(`Migrated ${name} into '${COLLECTIONS[name]}'`);
    }
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
