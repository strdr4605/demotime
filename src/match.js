// Which spec files belong to a page. The bar and `demotime check` share this file: it has no DOM access.
// A pattern is the "match" text of a spec file. ":name" matches one segment. A last "*" matches the rest, one or more
// segments. The last "/" makes no difference, except for "/" itself.
// A pattern can have a hash part for an app with a hash router: "/#/budget", "/app#/orders/:id". The hash part comes
// after the "#", starts with "/" and has the same grammar as the path part.
// A route is the text of a page: its path, or its path with "#" and its hash route, such as "/#/budget".
// No function here throws on bad spec text: a pattern that is not a path matches nothing.

const PARAM = /^:[A-Za-z_][A-Za-z0-9_]*$/;

// The route of a page. The argument is `location`, or an object with its "pathname" and "hash".
// The hash is a route only when it starts with "#/". Its query string is not part of the route.
// An anchor such as "#top" is no route: the result is then the path only.
export function routeOf({ pathname, hash } = {}) {
  const path = typeof pathname === 'string' ? pathname : '';
  if (typeof hash !== 'string' || !hash.startsWith('#/')) return path;

  return path + hash.split('?')[0];
}

// All specs of the page: the files that have the winning pattern, in the given order.
export function filesFor(specs, route) {
  const pattern = winner(specs.map((spec) => spec?.match), route);
  return pattern === null ? [] : specs.filter((spec) => spec?.match === pattern);
}

// The pattern that wins for a route, or null. The path parts decide first: the fewest parameters win. With the same
// number, the first segment from the left that is different decides: fixed text, then ":name", then "*".
// If the path parts are equal, a pattern with a hash part wins against a pattern without one. Two hash parts compare
// as the path parts do. The order of the input has no effect.
export function winner(patterns, route) {
  let best = null;

  for (const pattern of patterns) {
    const hit = matchParts(pattern, route);
    if (hit && (!best || compare(hit, best) < 0)) best = hit;
  }

  return best?.pattern ?? null;
}

// Null, or the number of parameters in the pattern. A last "*" is a parameter too: "/a/b" wins against "/a/*".
// The second argument is a path ("/orders/7") or a route with a hash ("/#/budget").
// A pattern without "#" ignores the hash of the route. A pattern with "#" needs a match of both parts.
export function matchPath(pattern, route) {
  const hit = matchParts(pattern, route);
  return hit ? { params: hit.path.params + (hit.hash?.params ?? 0) } : null;
}

// Two patterns with the same canonical text match the same pages. A value that is not text gives "".
export function canonical(pattern) {
  if (typeof pattern !== 'string') return '';
  return pattern.split('#').map(canonicalPart).join('#');
}

function canonicalPart(part) {
  return trimEnd(part)
    .split('/')
    .map((segment) => (PARAM.test(segment) ? ':' : segment))
    .join('/');
}

// Null, or { pattern, path, hash }. `path` and `hash` are { want, params }: the segments of that part of the pattern
// and the number of its parameters. `hash` is null for a pattern without "#".
function matchParts(pattern, route) {
  const want = patternParts(pattern);
  const have = routeParts(route);
  if (!want || !have) return null;

  const path = matchPart(want.path, have.path);
  // A route without a hash route is the hash route "/".
  const hash = want.hash === null ? null : matchPart(want.hash, have.hash ?? '/');
  return path && (want.hash === null || hash) ? { pattern, path, hash } : null;
}

// The path part and the hash part of a pattern. `hash` is null when there is no "#".
// Null when a part does not start with "/", when there are 2 or more "#", or when the hash part has a "?".
function patternParts(pattern) {
  if (typeof pattern !== 'string') return null;

  const [path, hash = null, ...more] = pattern.split('#');
  const ok = !more.length && path.startsWith('/') && (hash === null || (hash.startsWith('/') && !hash.includes('?')));
  return ok ? { path, hash } : null;
}

// The path and the hash route of a route. `hash` is null when the text after the first "#" does not start with "/".
function routeParts(route) {
  if (typeof route !== 'string' || !route.startsWith('/')) return null;

  const at = route.indexOf('#');
  if (at < 0) return { path: route, hash: null };

  const hash = route.slice(at + 1);
  return { path: route.slice(0, at), hash: hash.startsWith('/') ? hash : null };
}

function matchPart(pattern, path) {
  const want = segments(pattern);
  const have = segments(path);
  const rest = want.at(-1) === '*';
  if (rest ? have.length < want.length : have.length !== want.length) return null;

  const ok = want.every((part, i) => (rank(want, i) === 0 ? part === have[i] : have[i] !== ''));
  return ok ? { want, params: want.filter((_, i) => rank(want, i) > 0).length } : null;
}

// Below zero: `a` wins against `b`. Both match the same route.
function compare(a, b) {
  const path = comparePart(a.path, b.path);
  if (path) return path;

  if (Boolean(a.hash) !== Boolean(b.hash)) return a.hash ? -1 : 1;
  const hash = a.hash ? comparePart(a.hash, b.hash) : 0;
  if (hash) return hash;

  // The same pages with a different text ("/a/:x", "/a/:y"): the order of the text, so that the result is stable.
  return a.pattern < b.pattern ? -1 : a.pattern > b.pattern ? 1 : 0;
}

// Below zero: the part `a` wins. Zero: the two parts match the same texts.
function comparePart(a, b) {
  if (a.params !== b.params) return a.params - b.params;

  for (let i = 0; i < Math.min(a.want.length, b.want.length); i++) {
    const diff = rank(a.want, i) - rank(b.want, i);
    if (diff) return diff;
  }

  return 0;
}

// 0: fixed text, 1: ":name", 2: a last "*".
function rank(parts, i) {
  if (parts[i] === '*' && i === parts.length - 1) return 2;
  return PARAM.test(parts[i]) ? 1 : 0;
}

function segments(path) {
  return trimEnd(path).slice(1).split('/');
}

function trimEnd(path) {
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}
