import { ObjectId } from "mongodb";

export function stringId(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof ObjectId) {
    return value.toHexString();
  }
  if (typeof value === "object" && "$oid" in (value as Record<string, unknown>)) {
    return String((value as Record<string, unknown>).$oid);
  }
  return String(value);
}

export function asObjectId(value: unknown): ObjectId | string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof ObjectId) {
    return value;
  }
  if (typeof value === "object" && "$oid" in (value as Record<string, unknown>)) {
    const raw = String((value as Record<string, unknown>).$oid);
    return ObjectId.isValid(raw) ? new ObjectId(raw) : raw;
  }
  if (typeof value === "string") {
    return ObjectId.isValid(value) ? new ObjectId(value) : value;
  }
  return String(value);
}

export function parseNumberInt(value: unknown): unknown {
  if (typeof value === "object" && value !== null && "$numberInt" in value) {
    return Number.parseInt(String((value as Record<string, unknown>).$numberInt), 10);
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    return Number.parseInt(value, 10);
  }
  return value;
}

export function numericId(value: unknown): unknown {
  return parseNumberInt(value);
}
