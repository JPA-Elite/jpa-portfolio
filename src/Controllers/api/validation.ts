import { errors_response } from "@/core/responses";
import type { ValidatedResult } from "@/Requests/api/BaseRequest";

export function validation_error(result: ValidatedResult): Response | null {
  const [, errors, status_code] = result;
  if (errors) {
    return errors_response(errors, status_code);
  }
  return null;
}

export function validated_data(result: ValidatedResult): Record<string, any> {
  return result[0] ?? {};
}
