import { z } from "zod";
import { registerSchema } from "@/lib/validations/auth";

const httpsUrl = z
  .string()
  .trim()
  .max(300)
  .url()
  .refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  }, "Use a public HTTPS company website without credentials");

export const companyProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    website: httpsUrl,
    description: z.string().trim().min(40).max(3000),
    location: z.string().trim().min(2).max(160),
    registrationNumber: z.string().trim().min(3).max(100),
  })
  .strict();

export const companyRegistrationSchema = z
  .object({
    contactName: registerSchema.shape.name,
    email: registerSchema.shape.email,
    password: registerSchema.shape.password,
    company: companyProfileSchema,
    authorized: z.literal(true, {
      error:
        "Confirm you are authorized to represent this company and agree to the recruitment rules",
    }),
  })
  .strict();

export const internshipFieldsSchema = z
  .object({
    title: z.string().trim().min(5).max(120),
    description: z.string().trim().min(50).max(6000),
    skills: z
      .array(z.string().trim().min(1).max(50))
      .min(1)
      .max(15)
      .transform((skills) => [...new Set(skills)]),
    eligibility: z.string().trim().min(10).max(1500),
    durationWeeks: z.number().int().min(1).max(52),
    workMode: z.enum(["REMOTE", "HYBRID", "ONSITE"]),
    location: z.string().trim().min(2).max(160),
    stipendMonthly: z.number().int().min(0).max(1000000),
    currency: z.enum(["INR", "USD", "EUR", "GBP"]),
    deadline: z.iso.datetime({ offset: true }),
  })
  .strict();
export const createInternshipSchema = internshipFieldsSchema.extend({
  id: z.uuid(),
});
export const editInternshipSchema = internshipFieldsSchema.extend({
  id: z.string().min(1).max(100),
  expectedUpdatedAt: z.iso.datetime({ offset: true }),
});
export const internshipStatusSchema = z
  .object({
    id: z.string().min(1).max(100),
    status: z.enum(["OPEN", "CLOSED"]),
    expectedUpdatedAt: z.iso.datetime({ offset: true }),
  })
  .strict();
export const applyInternshipSchema = z
  .object({
    coverLetter: z.string().trim().min(30).max(2500),
    consent: z.literal("yes", {
      error: "Confirm sharing your profile and resume with this company",
    }),
  })
  .strict();
export const applicationDecisionSchema = z
  .object({
    id: z.string().min(1).max(100),
    expectedStatus: z.enum(["APPLIED", "SHORTLISTED"]),
    status: z.enum(["SHORTLISTED", "SELECTED", "REJECTED"]),
    note: z.string().trim().min(5).max(1000),
  })
  .strict();
export const withdrawApplicationSchema = z
  .object({
    id: z.string().min(1).max(100),
    status: z.literal("WITHDRAWN"),
  })
  .strict();
export const applicantProfileSchema = z.object({
  name: z.string(),
  email: z.string(),
  headline: z.string(),
  education: z.string(),
  skills: z.array(z.string()),
  githubUrl: z.string().nullable(),
  linkedinUrl: z.string().nullable(),
});

export type CompanyView = z.infer<typeof companyProfileSchema> & {
  id: string;
  userId: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  reviewNotes: string | null;
  updatedAt: string;
  createdAt: string;
};
export type InternshipView = z.infer<typeof internshipFieldsSchema> & {
  id: string;
  status: "OPEN" | "CLOSED" | "REMOVED";
  createdAt: string;
  updatedAt: string;
  moderationReason: string | null;
  company: {
    id: string;
    userId: string;
    name: string;
    website: string;
    description: string;
    location: string;
    status: CompanyView["status"];
  };
  _count?: { applications: number };
};
export type ApplicationView = {
  id: string;
  studentId: string;
  status: "APPLIED" | "SHORTLISTED" | "SELECTED" | "REJECTED" | "WITHDRAWN";
  coverLetter: string;
  profileSnapshot: z.infer<typeof applicantProfileSchema> | null;
  createdAt: string;
  updatedAt: string;
  internship: InternshipView;
  resume: { expiresAt: string } | null;
  events: {
    id: string;
    status: ApplicationView["status"];
    note: string;
    createdAt: string;
  }[];
};
