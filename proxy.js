import { SESSION_COOKIE, sessionFromCookie } from './lib/auth';

/**
 * The circus ideas book is for the ringmaster only. (Next.js proxy, formerly
 * middleware.)
 *
 * Same sign-in as the rest of the site (lib/auth.ts): email link at /login,
 * then a session cookie. Signed out → /login, which comes back to /book.
 * Signed in but not an admin (ADMIN_EMAILS) → 403.
 *
 * The landing page and the song page are untouched: the book is the only
 * locked path in the matcher below.
 */

export const config = {
  matcher: ['/book', '/book.html', '/creature', '/dev', '/looper', '/fingerville'],
};

// Folder pages (public/<folder>/index.html) load their CSS and JS by relative
// path, so they need the trailing slash. next.config.ts rewrites /creature/.
const FOLDERS = ['/creature', '/dev', '/looper', '/fingerville'];

/**
 * No sign-in in development (`next dev`, `vercel dev`). Not by hostname: under
 * `next start` request.url always says localhost, which would leave the book open.
 */
function isDevelopment() {
  return process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development';
}

export default async function proxy(request) {
  const { pathname } = new URL(request.url);
  if (FOLDERS.includes(pathname)) return Response.redirect(new URL(pathname + '/', request.url), 308);
  if (pathname !== '/book' && pathname !== '/book.html') return;
  if (isDevelopment()) return;

  const session = await sessionFromCookie(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', '/book');
    return Response.redirect(login, 307);
  }
  if (!session.admin) {
    return new Response(`Signed in as ${session.email}. Only the ringmaster can read the book.\n`, {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  // admin: fall through and serve the book
}
