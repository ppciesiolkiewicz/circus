import { NextResponse } from 'next/server';
import { SESSION_COOKIE, sessionFromCookie } from './lib/auth';

/**
 * The circus ideas book is for the ringmaster only. (Next.js proxy, formerly
 * middleware.)
 *
 * Same sign-in as the rest of the site (lib/auth.ts): email link at /login,
 * then a session cookie. Signed out → /login, which comes back to /book.
 * Signed in but not an admin (ADMIN_EMAILS) → 403.
 *
 * Locked paths are in LOCKED below: the book, the Fingerville ideas page, the Instagram notes and the LED staff notes.
 */

export const config = {
  // Everything but build files, so the player domain (below) can be fenced in.
  matcher: ['/((?!_next/static|_next/image).*)'],
};

/*
 * The player domain. Set PLAYER_URL (e.g. https://bigtop.example.com) to a
 * second domain on this same Vercel project: there "/" is the game and
 * nothing else on the site can be opened. The poster, screen and station QR
 * codes point at it (lib/qr.ts playUrl).
 */
const PLAYER_PATHS = ['/the-big-top/play', '/api/game', '/favicon.ico'];

function playerHost() {
  try {
    return process.env.PLAYER_URL ? new URL(process.env.PLAYER_URL).host : null;
  } catch {
    return null;
  }
}

function playerDomain(request, pathname) {
  const url = new URL(request.url);
  if (pathname === '/') return NextResponse.rewrite(new URL('/the-big-top/play' + url.search, request.url));
  if (PLAYER_PATHS.includes(pathname) || pathname.startsWith('/api/photo/') || pathname.startsWith('/_next/')) return NextResponse.next();
  return NextResponse.redirect(new URL('/', request.url), 307);
}

// Folder pages (public/<folder>/index.html) load their CSS and JS by relative
// path, so they need the trailing slash. next.config.ts rewrites /creature/.
const FOLDERS = ['/creature', '/dev', '/looper', '/fingerville', '/led-staff'];

/**
 * No sign-in in development (`next dev`, `vercel dev`). Not by hostname: under
 * `next start` request.url always says localhost, which would leave the book open.
 */
function isDevelopment() {
  return process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development';
}

// Admin-only pages → where /login sends you back to.
const LOCKED = {
  '/book': '/book',
  '/book.html': '/book',
  '/fingerville/ideas.html': '/fingerville/ideas.html',
  '/social.html': '/social.html',
  '/led-staff/': '/led-staff/',
  '/led-staff/index.html': '/led-staff/',
};

export default async function proxy(request) {
  const { pathname } = new URL(request.url);
  const host = playerHost();
  if (host && request.headers.get('host') === host) return playerDomain(request, pathname);
  if (FOLDERS.includes(pathname)) return Response.redirect(new URL(pathname + '/', request.url), 308);
  const locked = LOCKED[pathname];
  if (!locked) return;
  if (isDevelopment()) return;

  const session = await sessionFromCookie(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', locked);
    return Response.redirect(login, 307);
  }
  if (!session.admin) {
    return new Response(`Signed in as ${session.email}. Only the ringmaster can open this page.\n`, {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  // admin: fall through and serve the book
}
