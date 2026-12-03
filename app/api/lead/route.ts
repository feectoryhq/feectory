import { createClient } from "@/libs/supabase/server";
import { NextResponse, type NextRequest } from "next/server";

interface ApiErrorBody {
  error: string;
}

// Adds an email from the landing page's waitlist form to `leads`.
export async function POST(
  req: NextRequest,
): Promise<NextResponse<Record<string, never> | ApiErrorBody>> {
  const body: unknown = await req.json();
  const email = typeof body === "object" && body !== null && "email" in body ? body.email : undefined;

  if (!email) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  try {
    const supabase = createClient();
    const { error } = await supabase.from("leads").insert({ email });
    if (error) {
      console.error("Waitlist signup failed:", error.code);
      return NextResponse.json(
        { error: "Could not join the waitlist. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({});
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not join the waitlist. Please try again." },
      { status: 500 }
    );
  }
}
