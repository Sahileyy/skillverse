import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().max(254).email("Please enter a valid email address"),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(72, "Password must be at most 72 characters")
    .refine(
      (value) => new TextEncoder().encode(value).length <= 72,
      "Password must fit within 72 UTF-8 bytes",
    ),
  role: z.enum(["STUDENT", "MENTOR"], {
    error: "Role must be STUDENT or MENTOR",
  }),
});

export const loginSchema = z.object({
  email: z.string().trim().max(254).email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required").max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
