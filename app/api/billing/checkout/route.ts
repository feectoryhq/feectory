import { handleCheckoutRequest } from "@/libs/billing/handlers";
import { userBillingDeps } from "@/libs/billing/server";

export const dynamic = "force-dynamic";

// Starts a Stripe Checkout session for the signed-in user (see libs/billing/handlers.ts).
export async function POST(req: Request): Promise<Response> {
  return handleCheckoutRequest(req, await userBillingDeps());
}
