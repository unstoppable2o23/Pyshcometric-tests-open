import type { NextRequest } from 'next/server';
import { orgSubdomainMiddleware } from './org-subdomain';
import { NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const result = orgSubdomainMiddleware(request);
  if (result) return result;
  // Continue without org override
  return NextResponse.next();
}