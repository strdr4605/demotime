// Which spec files belong to a path. The bar and `demotime check` share this file: it has no DOM access.
// A pattern is the "match" text of a spec file. ":name" matches one segment. A last "*" matches the rest, one or more
// segments. The last "/" makes no difference, except for "/" itself.
// No function here throws on bad spec text: a pattern that is not a path matches nothing.

const PARAM = /^:[A-Za-z_][A-Za-z0-9_]*$/;

// All specs of the page: the files that have the winning pattern, in the given order.
export function filesFor(specs, pathname) {
  const pattern = winner(specs.map((spec) => spec?.match), pathname);
  return pattern === null ? [] : specs.filter((spec) => spec?.match === pattern);
}

// The pattern that wins for a path, or null. The fewest parameters win. With the same number, the first segment from
// the left that is different decides: fixed text, then ":name", then "*". The order of the input has no effect.
export function winner(patterns, pathname) {
  let best = null;

  for (const pattern of patterns) {
    const hit = matchPath(pattern, pathname);
    if (hit && (!best || compare({ pattern, ...hit }, best) < 0)) best = { pattern, ...hit };
  }

  return best?.pattern ?? null;
}

// Null, or the number of parameters in the pattern. A last "*" is a parameter too: "/a/b" wins against "/a/*".
export function matchPath(pattern, pathname) {
  if (!isPath(pattern) || !isPath(pathname)) return null;

  const want = segments(pattern);
  const have = segments(pathname);
  const rest = want.at(-1) === '*';
  if (rest ? have.length < want.length : have.length !== want.length) return null;

  const ok = want.every((part, i) => (rank(want, i) === 0 ? part === have[i] : have[i] !== ''));
  return ok ? { params: want.filter((_, i) => rank(want, i) > 0).length } : null;
}

// Two patterns with the same canonical text match the same paths. A value that is not text gives "".
export function canonical(pattern) {
  if (typeof pattern !== 'string') return '';
  return trimEnd(pattern)
    .split('/')
    .map((part) => (PARAM.test(part) ? ':' : part))
    .join('/');
}

// Below zero: `a` wins against `b`. Both match the same path.
function compare(a, b) {
  if (a.params !== b.params) return a.params - b.params;

  const x = segments(a.pattern);
  const y = segments(b.pattern);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const diff = rank(x, i) - rank(y, i);
    if (diff) return diff;
  }

  // The same pages with a different text ("/a/:x", "/a/:y"): the order of the text, so that the result is stable.
  return a.pattern < b.pattern ? -1 : a.pattern > b.pattern ? 1 : 0;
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

function isPath(value) {
  return typeof value === 'string' && value.startsWith('/');
}
