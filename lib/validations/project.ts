import { z } from "zod";

export const createProjectSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(30).max(4000),
  skillsNeeded: z
    .array(z.string().trim().min(1).max(40))
    .min(1)
    .max(12)
    .transform((skills) => [...new Set(skills)]),
  contactInfo: z.string().trim().max(300).default(""),
});
export const updateProjectSchema = createProjectSchema
  .omit({ id: true })
  .partial()
  .extend({
    id: z.string().min(1).max(100),
    status: z.enum(["OPEN", "CLOSED", "REMOVED"]).optional(),
    contactInfo: z.string().trim().max(300).optional(),
  })
  .strict();

export const joinProjectSchema = z.object({
  message: z.string().trim().min(10).max(1500),
});
export const decideProjectRequestSchema = z.object({
  requestId: z.string().min(1).max(100),
  status: z.enum(["ACCEPTED", "REJECTED"]),
});

export type ProjectPerson = { id: string; name: string; image: string | null };
export type ProjectRequest = {
  id: string;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
  student: ProjectPerson;
};
export type CommunityProject = {
  status: "OPEN" | "CLOSED" | "REMOVED";
  id: string;
  title: string;
  description: string;
  skillsNeeded: string[];
  createdAt: string;
  user: ProjectPerson;
  memberCount: number;
  pendingCount: number | null;
  contactInfo: string | null;
  myRequest: { id: string; status: ProjectRequest["status"] } | null;
};
