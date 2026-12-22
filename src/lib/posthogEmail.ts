export const POSTHOG_DOMAIN = '@posthog.com'

export function isPosthogEmail(email: string | null | undefined) {
  return !!email?.trim().toLowerCase().endsWith(POSTHOG_DOMAIN)
}
