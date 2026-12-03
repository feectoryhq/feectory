import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { parseWaitlistEmail } from "@/libs/waitlist";

interface ApiErrorBody {
  error: string;
}

const FAILED = "Could not join the waitlist. Please try again.";

// Adds an email from the landing page's waitlist form to `leads`.
export async function POST(
  req: NextRequest,
): Promise<NextResponse<Record<string, never> | ApiErrorBody>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body with an email" }, { status: 400 });
  }

  const email = parseWaitlistEmail(body);
  if (!email) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.from("leads").insert({ email });
    if (error) {
      console.error("Waitlist signup failed:", error.code);
      return NextResponse.json({ error: FAILED }, { status: 500 });
    }
    return NextResponse.json({});
  } catch (e) {
    console.error("Waitlist signup failed:", e);
    return NextResponse.json({ error: FAILED }, { status: 500 });
  }
}
