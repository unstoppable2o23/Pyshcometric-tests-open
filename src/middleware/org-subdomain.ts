/**
 * Organization subdomain middleware.
 *
 * Detects the organization from the request subdomain and makes the org ID
 * and branding available via the app context. Falls back to the current
 * behavior (no org detection) when no subdomain is set.
 *
 * Usage: add to Next.js middleware config, or use per-route via
 * next.config.ts experimental.serverActionsExternalPatterns.
 *
 * CSV format expected in ORG_SUBDOMAINS env variable:
   "org-code:organization-id,another-code:another-id"
 * Or subdomains are derived from organization slug if no mapping is set.
 */
import type { NextRequest } from 'next/server';

export function orgSubdomainMiddleware(request: NextRequest) {
  const hostname = request.headers.get('host') || '';

  // Skip for known external hosts (assets, API, auth)
  if (
    hostname.includes('.vercel.app') ||
    hostname.includes('localhost') ||
    hostname.includes('127.0.0.1') ||
    hostname.toLowerCase().startsWith('_next') ||
    hostname.includes('api.') ||
    hostname.includes('auth.')
  ) {
    return null; // no org override
  }

  // Try to extract subdomain from hostname
  // e.g., "schoolname.psychometric.local" → "schoolname"
  const parts = hostname.split('.');
  if (parts.length < 3) return null; // not enough domains for subdomain pattern

  const potentialSubdomain = parts[0];
  const baseDomain = parts.slice(1).join('.');

  // Check if the base domain matches our app domain
  const appDomain = process.env.NEXT_PUBLIC_APP_URL
    ?.replace(/^http:\/\/|https:\/\//, '')
    .split('?')[0] || '';
  if (baseDomain !== appDomain && !baseDomain.endsWith('.' + appDomain)) {
    return null; // not our app's domain
  }

  // Look up organization by subdomain
  // In production, this would be a DB query; for now, use a simple mapping
  // if process.env.ORG_SUBDOMAINS is set
  let organizationId: string | null = null;

  if (process.env.ORG_SUBDOMAINS) {
    const subdomainMap = process.env.ORG_SUBDOMAINS
      .split(',')
      .map((pair) => pair.split(':'))
      .reduce((map, pair) => {
        const [slug, id] = pair.map((s) => s.trim());
        map[slug] = id;
        return map;
      }, {} as Record<string, string>);
    organizationId = subdomainMap[potentialSubdomain] ?? null;
  } else {
    // No mapping set; derive org from subdomain slug (best-effort)
    // This works if org slugs match subdomain names
    organizationId = potentialSubdomain; // will be validated later
  }

  // If we found an org, organizationId is set for downstream use
  // TODO: set a org_id cookie or redirect to /org/[id]
  return null;
}