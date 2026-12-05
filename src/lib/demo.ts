/** Demo personas / seed reset. Off by default for live events. */
export function isDemoEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_DEMO === "true";
}

/** Email that becomes admin (+ attached to first event) on signup. */
export function getOrganizerBootstrapEmail(): string | null {
  const email = process.env.ORGANIZER_EMAIL?.trim().toLowerCase();
  return email || null;
}
