import { handleWebhookRequest } from "@/libs/billing/handlers";
import { webhookDeps } from "@/libs/billing/server";

export const dynamic = "force-dynamic";

// Stripe sends subscription and invoice events here (see libs/billing/webhook.ts).
// It's left out of the middleware: Stripe has no session, and the signature
// check is its authentication.
export async function POST(req: Request): Promise<Response> {
  return handleWebhookRequest(req, webhookDeps());
}
