/**
 * "Laman web surau" through the box. SECURITY scope. A web page of the box (the iPad) may not call the cloud itself (the
 * cloud takes no other origin), so the box carries the calls of publicItems/routes.ts to
 * `/api/sync/public-relay/...` on its cloud, signed as the timetable import is (kuliahImport/relaySign.ts).
 */

export const PUBLIC_RELAY_PREFIX = '/api/sync/public-relay';

/** Exactly the routes of publicItems/routes.ts, with no query. */
const PATH_RE =
  /^\/api\/sync\/public-relay\/(public-items|public-items\/[a-z0-9-]{1,40}\/(enable|disable|rotate|sites)|public-posts|public-posts\/[A-Za-z]{1,30}\/[A-Za-z0-9_-]{1,100})$/;

export function isPublicRelayPath(pathWithQuery: string): boolean {
  return PATH_RE.test(pathWithQuery);
}

/** The permission a route asks, as in the route table (auth/authz.ts): the items are the Pentadbir's. */
export const publicRelayNeeds = (path: string): 'settings:write' | 'content:write' =>
  path.startsWith(`${PUBLIC_RELAY_PREFIX}/public-items`) ? 'settings:write' : 'content:write';
