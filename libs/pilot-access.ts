const parseEmails = (value = "") =>
  value
    .split(/[;,\s]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

export function hasPilotAccess(user: { email?: string | null } | null | undefined): boolean {
  if (!user?.email) return false;
  const allowedEmails = new Set([
    ...parseEmails(process.env.PILOT_EMAILS),
    ...parseEmails(process.env.ADMIN_EMAILS),
  ]);
  return allowedEmails.has(user.email.toLowerCase());
}
