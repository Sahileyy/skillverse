import { createAssessmentAttempt, assessmentError } from "@/lib/assessments";

export async function POST(request: Request) {
  try { return await createAssessmentAttempt(await request.json()); }
  catch (error) { return assessmentError(error); }
}
