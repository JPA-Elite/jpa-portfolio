import { ObjectId } from "mongodb";
import { BaseRepository, MongoDocument } from "@/Repositories/BaseRepository";
import type { IAuthRepository } from "@/Repositories/Interfaces/IAuthRepository";
import { MongoCollections } from "@/constants/db_collections";

export class AuthRepository extends BaseRepository implements IAuthRepository {
  constructor() {
    super(MongoCollections.USERS);
  }

  async find_by_username(username: string): Promise<MongoDocument | null> {
    return this.find_one({ username, role: "admin" });
  }

  async find_by_id(id: string): Promise<MongoDocument | null> {
    return this.find_one({ _id: new ObjectId(id) });
  }

  async update_user(id: string, data: MongoDocument): Promise<unknown> {
    return this.update_one({ _id: new ObjectId(id) }, { $set: data });
  }

  async get_face_records(id: string): Promise<MongoDocument> {
    return (await this.find_one({ _id: new ObjectId(id) })) ?? {};
  }

  async update_face_reference(
    id: string,
    face_crop_b64: string,
    registered_at: string,
  ): Promise<boolean> {
    const result = await this.update_one(
      { _id: new ObjectId(id) },
      {
        $set: {
          face_reference_crop_b64: face_crop_b64,
          face_reference_hash: "",
          face_last_registered_at: registered_at,
        },
      },
      false,
    );
    return result.matchedCount > 0;
  }

  async update_face_verified(id: string, verified_at: string, distance: number): Promise<boolean> {
    const result = await this.update_one(
      { _id: new ObjectId(id) },
      {
        $set: {
          face_last_verified_at: verified_at,
          face_last_verify_distance: distance,
        },
      },
      false,
    );
    return result.matchedCount > 0;
  }

  async get_user_email(id: string): Promise<string> {
    const user_doc = (await this.find_by_id(id)) ?? {};
    return String(user_doc.email || "").trim();
  }
}
