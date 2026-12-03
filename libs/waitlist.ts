// Validation for the landing page's waitlist signups (POST /api/lead).

const MAX_EMAIL_LENGTH = 320;
// Deliberately simple: one "@", no spaces, and a dot in the domain. Supabase
// sends nothing to these addresses, so this only keeps obvious junk out.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns the normalised email from a request body, or null if it isn't a usable address. */
export function parseWaitlistEmail(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("email" in body)) return null;
  const { email } = body as { email: unknown };
  if (typeof email !== "string") return null;
  const normalised = email.trim().toLowerCase();
  if (normalised.length === 0 || normalised.length > MAX_EMAIL_LENGTH) return null;
  return EMAIL_PATTERN.test(normalised) ? normalised : null;
}
