import { z } from "zod";

export const LoginFormSchema = z.object({
  username: z.string(),
  password: z.string(),
  remember: z.boolean(),
});

export type LoginFormValues = z.infer<typeof LoginFormSchema>;

export class LoginForm {
  static parse(raw: unknown): LoginFormValues {
    const source = (raw ?? {}) as Record<string, unknown>;
    const remember = source.remember;
    return LoginFormSchema.parse({
      username: typeof source.username === "string" ? source.username : "",
      password: typeof source.password === "string" ? source.password : "",
      remember:
        typeof remember === "boolean"
          ? remember
          : ["1", "true", "yes", "on"].includes(String(remember ?? "").trim().toLowerCase()),
    });
  }
}
