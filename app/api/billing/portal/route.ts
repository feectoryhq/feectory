import { handlePortalRequest } from "@/libs/billing/handlers";
import { userBillingDeps } from "@/libs/billing/server";

export const dynamic = "force-dynamic";

// Opens the Stripe Customer Portal for the signed-in user (see libs/billing/handlers.ts).
export async function POST(req: Request): Promise<Response> {
  return handlePortalRequest(req, await userBillingDeps());
}
