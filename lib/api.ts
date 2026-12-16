import { NextResponse } from "next/server";
import { z } from "zod";

export async function parseBody<T extends z.ZodTypeAny>(request: Request, schema: T): Promise<
  | { ok: true; data: z.infer<T> }
  | { ok: false; response: NextResponse }
> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ message: "Invalid JSON body." }, { status: 400 })
    };
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    return {
      ok: false,
      response: NextResponse.json({
        message: "Invalid request body.",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      }, { status: 400 })
    };
  }

  return { ok: true, data: result.data };
}
