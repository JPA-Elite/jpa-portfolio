import { vi } from "vitest";

export type FakeCursor = {
  sort: ReturnType<typeof vi.fn>;
  skip: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  toArray: ReturnType<typeof vi.fn>;
};

export type FakeCollection = Record<string, ReturnType<typeof vi.fn>>;

export function fake_cursor(rows: unknown[] = []): FakeCursor {
  const cursor: FakeCursor = {
    sort: vi.fn(() => cursor),
    skip: vi.fn(() => cursor),
    limit: vi.fn(() => cursor),
    toArray: vi.fn(async () => rows),
  };
  return cursor;
}

export function fake_collection(rows: unknown[] = []): {
  collection: FakeCollection;
  cursor: FakeCursor;
} {
  const cursor = fake_cursor(rows);
  const collection: FakeCollection = {
    find: vi.fn(() => cursor),
    findOne: vi.fn(async () => null),
    countDocuments: vi.fn(async () => 0),
    insertOne: vi.fn(async () => ({ insertedId: "64b000000000000000000000" })),
    insertMany: vi.fn(async () => ({ insertedIds: {} })),
    updateOne: vi.fn(async () => ({ matchedCount: 1, modifiedCount: 1, upsertedId: null })),
    updateMany: vi.fn(async () => ({ matchedCount: 0, modifiedCount: 0, upsertedId: null })),
    deleteOne: vi.fn(async () => ({ deletedCount: 1 })),
    deleteMany: vi.fn(async () => ({ deletedCount: 0 })),
    aggregate: vi.fn(() => cursor),
  };
  return { collection, cursor };
}
