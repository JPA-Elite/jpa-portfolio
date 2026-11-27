import type { MongoDocument } from "@/Repositories/BaseRepository";

export interface IAuthRepository {
  find_by_username(username: string): Promise<MongoDocument | null>;
  find_by_id(id: string): Promise<MongoDocument | null>;
  update_user(id: string, data: MongoDocument): Promise<unknown>;
  get_face_records(id: string): Promise<MongoDocument>;
  update_face_reference(id: string, face_crop_b64: string, registered_at: string): Promise<boolean>;
  update_face_verified(id: string, verified_at: string, distance: number): Promise<boolean>;
  get_user_email(id: string): Promise<string>;
}
