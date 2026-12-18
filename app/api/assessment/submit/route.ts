import { submitAssessment, assessmentError } from "@/lib/assessments";
export async function POST(request: Request) {
  try { return await submitAssessment(await request.json()); }
  catch (error) { return assessmentError(error); }
}
