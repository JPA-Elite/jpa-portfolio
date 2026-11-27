import { Collection, Document, UpdateFilter, OptionalUnlessRequiredId } from "mongodb";
import { getCollection } from "@/lib/mongodb";

export type MongoDocument = Record<string, any>;

export type SortSpec = Array<[string, 1 | -1]>;

export class BaseRepository {
  protected readonly collectionName: string;

  constructor(collectionName: string) {
    this.collectionName = collectionName;
  }

  protected async getCollection(): Promise<Collection<MongoDocument>> {
    return getCollection<MongoDocument>(this.collectionName);
  }

  async find(
    filter: Document = {},
    projection?: Document,
    sort?: SortSpec,
    skip = 0,
    limit = 0,
  ): Promise<MongoDocument[]> {
    let cursor = (await this.getCollection()).find(filter, { projection });
    if (sort?.length) {
      cursor = cursor.sort(sort as [string, 1 | -1][]);
    }
    if (skip) {
      cursor = cursor.skip(skip);
    }
    if (limit) {
      cursor = cursor.limit(limit);
    }
    return cursor.toArray();
  }

  async find_one(
    filter: Document,
    projection?: Document,
  ): Promise<MongoDocument | null> {
    return (await this.getCollection()).findOne(filter, { projection });
  }

  async count_documents(filter: Document): Promise<number> {
    return (await this.getCollection()).countDocuments(filter);
  }

  async insert_one(
    document: OptionalUnlessRequiredId<MongoDocument>,
  ): Promise<{ insertedId: unknown }> {
    const result = await (await this.getCollection()).insertOne(document);
    return { insertedId: result.insertedId };
  }

  async insert_many(
    documents: OptionalUnlessRequiredId<MongoDocument>[],
  ): Promise<{ insertedIds: Record<number, unknown> }> {
    const result = await (await this.getCollection()).insertMany(documents);
    return { insertedIds: result.insertedIds };
  }

  async update_one(
    filter: Document,
    update: UpdateFilter<MongoDocument> | Document,
    upsert = false,
  ): Promise<{ matchedCount: number; modifiedCount: number; upsertedId?: unknown }> {
    const result = await (await this.getCollection()).updateOne(filter, update, { upsert });
    return {
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
      upsertedId: result.upsertedId ?? undefined,
    };
  }

  async update_many(
    filter: Document,
    update: UpdateFilter<MongoDocument> | Document,
    upsert = false,
  ): Promise<{ matchedCount: number; modifiedCount: number; upsertedId?: unknown }> {
    const result = await (await this.getCollection()).updateMany(filter, update, { upsert });
    return {
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
      upsertedId: result.upsertedId ?? undefined,
    };
  }

  async delete_one(filter: Document): Promise<{ deletedCount: number }> {
    const result = await (await this.getCollection()).deleteOne(filter);
    return { deletedCount: result.deletedCount };
  }

  async delete_many(filter: Document): Promise<{ deletedCount: number }> {
    const result = await (await this.getCollection()).deleteMany(filter);
    return { deletedCount: result.deletedCount };
  }

  async aggregate(
    pipeline: Document[],
    allowDiskUse = false,
  ): Promise<MongoDocument[]> {
    return (await this.getCollection())
      .aggregate<MongoDocument>(pipeline, { allowDiskUse })
      .toArray();
  }
}
