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

/** Admins can open /admin to curate the catalog (when the admin is configured). */
export function isAdmin(user: { email?: string | null } | null | undefined): boolean {
  if (!user?.email) return false;
  return parseEmails(process.env.ADMIN_EMAILS).includes(user.email.toLowerCase());
}
