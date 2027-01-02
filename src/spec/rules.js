// The rules for a screen file (.demotime/screens/<name>.json) and for the files of one page. They are the source of truth for the format.
// schema/screen.schema.json is a copy for editors and agents: test/schema.test.js makes sure that the two agree.
// This file reads no other file and has no DOM access. The rules that need the file system are in `demotime check`.
import { canonical } from '../match.js';
import { checkTours } from '../onboarding.js';
import { checkStates } from '../states.js';

/**
 * One problem in a screen file. If a necessary key is missing, `pointer` includes that key.
 * @typedef {{ rule: string, severity: 'error'|'warn', pointer: (string|number)[], path: string, message: string }} Problem
 */

/** @typedef {'verified'|'needs-confirmation'} Status */

/**
 * Who can use a part. It has `rule`, `roles` or both.
 * @typedef {object} Permission
 * @property {string} [rule]
 * @property {Record<string, 'allowed'|'denied'>} [roles]
 * @property {string[]} [evidence]
 * @property {Status} [status]
 */

/**
 * One part of the page.
 * @typedef {object} Annotation
 * @property {string} selector
 * @property {string} does
 * @property {string} [opens]
 * @property {Permission} [permission]
 * @property {string[]} [evidence] Each entry is "path:line" or "path:line-line".
 * @property {Status} [status]
 * @property {string} [skip]
 * @property {Record<string, unknown>} [meta]
 */

/**
 * One screen file.
 * @typedef {object} Screen
 * @property {string} match
 * @property {string} [$schema]
 * @property {string} [screen]
 * @property {string} [title]
 * @property {string} [description]
 * @property {string} [example]
 * @property {string} [skip]
 * @property {string[]} [roles]
 * @property {Record<string, Annotation>} [annotations]
 * @property {object[]} [tours] See checkTours in src/onboarding.js.
 * @property {object[]} [states] See checkStates in src/states.js.
 * @property {Record<string, unknown>} [meta]
 */

/** The rules that only the code has: the schema does not express them. */
export const CODE_ONLY_RULES = new Set([
  'count/max', // a warning
  'evidence/missing', // a "verified" entry without evidence. It is always an error
  'roles/unknown', // a reference to the "roles" of the screen
  'route/match', // the 4 "route" rules compare the files of a page
  'route/title',
  'route/roles',
  'route/selector',
  'selector/balance', // brackets and quotes in pairs
  'tour/duplicate', // an id that is unique in its list
  'tour/screen', // a reference to another file
  'tour/step', // a reference to an annotation
  'tour/go-order', // a comparison of 2 steps
  'tour/press-count', // a count of the steps with "press"
  'tour/units', // the bar counts UTF-16 units, the schema counts characters
  'state/duplicate', // an id that is unique in its list
  'state/part', // a reference to an annotation
  'state/units', // the same as tour/units
]);

/**
 * Checks one screen file. It accepts any JSON value and does not throw.
 * @param {unknown} spec The parsed file.
 * @param {{ name?: string, screens?: Map<string, unknown> }} [options] `name`: the file name without ".json".
 *   `screens`: all screens by name, for tour steps on other pages.
 * @returns {Problem[]}
 */
export function checkScreen(spec, { name, screens } = {}) {
  if (!isObject(spec)) return [problem('screen/shape', [], 'The file must have one JSON object.')];

  return [...screenRules(spec), ...annotationsRules(spec), ...toursRules(spec, name, screens), ...statesRules(spec)];
}

/**
 * Compares the files of each page. A problem is in each file of the pair. It does not throw.
 * @param {Map<string, unknown>} specs All screens by name, in name order.
 * @returns {(Problem & { name: string, match: string })[]} `name`: the screen with the problem. `match`: its "match".
 */
export function checkRoutes(specs) {
  return [...pagesOf(specs).values()].flatMap((files) => [...routeRules(files)]);
}

/**
 * Puts the screens with the same page together. A screen without a correct "match" has no page.
 * @param {Map<string, unknown>} specs The screens by name.
 * @returns {Map<string, { name: string, spec: Screen }[]>} The key is the canonical text of "match".
 */
export function pagesOf(specs) {
  const pages = new Map();

  for (const [name, spec] of specs) {
    if (!isObject(spec) || !fits(spec.match, MATCH)) continue;

    const page = canonical(spec.match);
    if (!pages.has(page)) pages.set(page, []);
    pages.get(page).push({ name, spec });
  }

  return pages;
}

/**
 * Finds the line and the column of a pointer, for an editor. Both start at 1. The column counts UTF-16 units.
 * The result is the position of the key for an object member, and of the value for a list entry or the root.
 * If the pointer does not exist, the result is the position of the deepest parent that exists.
 * @param {string} text The JSON text of the file.
 * @param {(string|number)[]} pointer
 * @returns {{ line: number, column: number }}
 */
export function locate(text, pointer) {
  let value = skipSpace(text, 0);
  let found = value;

  for (const part of pointer) {
    const next = text[value] === '{' ? findMember(text, value, String(part)) : text[value] === '[' ? findEntry(text, value, part) : null;
    if (!next) break;
    found = next.at;
    value = next.value;
  }

  const lines = text.slice(0, found).split(/\r\n|\r|\n/);
  return { line: lines.length, column: lines.at(-1).length + 1 };
}

// ---- Screen, annotation, permission

const SCREEN_KEYS = ['$schema', 'screen', 'title', 'description', 'match', 'example', 'skip', 'roles', 'annotations', 'tours', 'states', 'meta'];
const ANNOTATION_KEYS = ['selector', 'does', 'opens', 'permission', 'evidence', 'status', 'skip', 'meta'];
const PERMISSION_KEYS = ['rule', 'roles', 'evidence', 'status'];
const STATUSES = ['verified', 'needs-confirmation'];
const ACCESS = ['allowed', 'denied'];
const MAX_ANNOTATIONS = 12;
const MAX_NAME = 64;

// These patterns are the same as in the schema. The "u" flag is the one that schema validators use.
const NAME = /^[A-Za-z0-9_-]+$/u;
// MATCH: a path part, then optionally "#" and a hash part with the same grammar, for an app with a hash router.
const MATCH_PART = String.raw`(/|/\*|(/([^/?#*:\s]+|:[A-Za-z_][A-Za-z0-9_]*))+(/\*|/)?)`;
const MATCH = new RegExp(`^${MATCH_PART}(#${MATCH_PART})?$`, 'u');
const EXAMPLE = /^\/[^#\s]*(#\/[^#\s]*)?$/u;
const ROLE_SELECTOR = /^role=[\w-]+\[name=".*"\]$/u;
const EVIDENCE = /^[^\s:/\\][^:\\]*:[1-9][0-9]*(-[1-9][0-9]*)?$/u;

function* screenRules(spec) {
  yield* unknownKeys(spec, [], SCREEN_KEYS);

  if (!Object.hasOwn(spec, 'match')) yield problem('match/shape', ['match'], '"match" is missing');
  else if (!fits(spec.match, MATCH)) {
    yield problem('match/shape', ['match'], '"match" must be a URL path such as "/orders/:id", or a path with a hash route such as "/#/orders/:id": no "?", no space, "*" only as the last segment, and at most one "#" with a "/" after it');
  }

  if (Object.hasOwn(spec, '$schema') && typeof spec.$schema !== 'string') yield problem('screen/shape', ['$schema'], '"$schema" must be text');
  yield* nameRule(spec, 'screen', [], 'screen/shape');
  yield* textRule(spec, 'title', [], 'screen/shape');
  yield* textRule(spec, 'description', [], 'screen/shape');
  yield* textRule(spec, 'skip', [], 'screen/shape');
  if (Object.hasOwn(spec, 'example') && !fits(spec.example, EXAMPLE)) {
    yield problem('screen/shape', ['example'], '"example" must start with "/" and have no space. A hash part is permitted only as a hash route: one "#" with a "/" after it');
  }

  if (Object.hasOwn(spec, 'roles')) yield* rolesRules(spec.roles);
  yield* metaRule(spec, []);
}

function* rolesRules(roles) {
  if (!Array.isArray(roles)) return yield problem('roles/shape', ['roles'], '"roles" must be a list');

  for (const [i, role] of roles.entries()) {
    if (!isText(role)) yield problem('roles/shape', ['roles', i], 'A role must be text that is not empty');
    else if (roles.indexOf(role) < i) yield problem('roles/shape', ['roles', i], `The role "${role}" is in the list twice`);
  }
}

function* annotationsRules(spec) {
  if (!Object.hasOwn(spec, 'annotations')) return;
  const { annotations } = spec;
  if (!isObject(annotations)) return yield problem('annotation/shape', ['annotations'], '"annotations" must be an object');

  const count = Object.keys(annotations).length;
  if (count > MAX_ANNOTATIONS) {
    yield problem('count/max', ['annotations'], `The screen has ${count} annotations. Keep it at ${MAX_ANNOTATIONS} or fewer`, 'warn');
  }

  const roles = Array.isArray(spec.roles) ? spec.roles : null;
  for (const [key, annotation] of Object.entries(annotations)) {
    const at = ['annotations', key];
    if (!isName(key)) yield problem('annotation/name', at, `An annotation name must use letters, digits, "_" and "-" only, ${MAX_NAME} at most`);
    yield* annotationRules(annotation, at, roles);
  }
}

function* annotationRules(annotation, at, roles) {
  if (!isObject(annotation)) return yield problem('annotation/shape', at, 'An annotation must be an object');
  yield* unknownKeys(annotation, at, ANNOTATION_KEYS);

  yield* selectorRules(annotation, at);
  yield* textRule(annotation, 'does', at, 'annotation/shape', { required: true });
  yield* textRule(annotation, 'opens', at, 'annotation/shape');
  yield* textRule(annotation, 'skip', at, 'annotation/shape');

  if (Object.hasOwn(annotation, 'permission')) yield* permissionRules(annotation.permission, [...at, 'permission'], roles);
  yield* statusRule(annotation, at);
  yield* evidenceRules(annotation, at);
  yield* metaRule(annotation, at);
}

function* selectorRules(annotation, at) {
  const { selector } = annotation;
  const here = [...at, 'selector'];

  if (!Object.hasOwn(annotation, 'selector')) yield problem('annotation/shape', here, '"selector" is missing');
  else if (typeof selector !== 'string' || !selector) yield problem('annotation/shape', here, '"selector" must be text that is not empty');
  else if (selector.startsWith('role=')) {
    if (!ROLE_SELECTOR.test(selector)) yield problem('selector/syntax', here, 'A role selector must have the form role=<role>[name="<accessible name>"]');
  } else if (!isBalanced(selector)) yield problem('selector/balance', here, 'The brackets or the quotes of the selector are not in pairs');
}

function* permissionRules(permission, at, screenRoles) {
  if (!isObject(permission)) return yield problem('permission/shape', at, '"permission" must be an object');
  yield* unknownKeys(permission, at, PERMISSION_KEYS);

  if (!Object.hasOwn(permission, 'rule') && !Object.hasOwn(permission, 'roles')) {
    yield problem('permission/shape', at, '"permission" needs "rule", "roles" or both');
  }
  yield* textRule(permission, 'rule', at, 'permission/shape');

  if (Object.hasOwn(permission, 'roles')) {
    const here = [...at, 'roles'];
    const roles = isObject(permission.roles) ? Object.entries(permission.roles) : [];
    if (!roles.length) yield problem('permission/shape', here, '"roles" must be an object with 1 or more roles');

    for (const [role, access] of roles) {
      if (!ACCESS.includes(access)) yield problem('roles/value', [...here, role], `The access of "${role}" must be "allowed" or "denied"`);
      if (screenRoles && !screenRoles.includes(role)) yield problem('roles/unknown', [...here, role], `"${role}" is not in the "roles" of the screen`);
    }
  }

  yield* statusRule(permission, at);
  yield* evidenceRules(permission, at);
}

// ---- The files of one page

function* routeRules(files) {
  if (files.length < 2) return;

  for (const [file, other] of pairs(files, (f) => f.spec.match)) {
    yield routeProblem(file, 'route/match', ['match'], `"${file.spec.match}" and "${other.spec.match}" (${other.name}.json) match the same pages. Write the same text in both files.`, 'error');
  }

  const titled = files.filter((f) => isText(f.spec.title));
  for (const [file, other] of pairs(titled, (f) => f.spec.title)) {
    yield routeProblem(file, 'route/title', ['title'], `The title is "${file.spec.title}", but ${other.name}.json has "${other.spec.title}" for the same page. Keep one title.`);
  }

  // The order is important: it is the order of the roles on the card.
  const withRoles = files.filter((f) => Array.isArray(f.spec.roles));
  for (const [file, other] of pairs(withRoles, (f) => JSON.stringify(f.spec.roles))) {
    yield routeProblem(file, 'route/roles', ['roles'], `The "roles" are not the same as in ${other.name}.json, for the same page.`);
  }

  for (const parts of partsBySelector(files).values()) {
    for (const [part, other] of pairs(parts, (p) => p.file.name)) {
      const message = `"${part.key}" has the same selector as "${other.key}" in ${other.file.name}.json. Inspect shows only one of them.`;
      yield routeProblem(part.file, 'route/selector', ['annotations', part.key, 'selector'], message);
    }
  }
}

function partsBySelector(files) {
  const parts = new Map();

  for (const file of files) {
    const annotations = isObject(file.spec.annotations) ? file.spec.annotations : {};
    for (const [key, annotation] of Object.entries(annotations)) {
      const selector = isObject(annotation) ? annotation.selector : null;
      if (!isText(selector)) continue;

      if (!parts.has(selector)) parts.set(selector, []);
      parts.get(selector).push({ key, file });
    }
  }

  return parts;
}

// Each entry with the first entry that has a different value. If all values are equal, there are no pairs.
function pairs(list, valueOf) {
  const first = list[0];
  const second = list.find((entry) => valueOf(entry) !== valueOf(first));

  return second ? list.map((entry) => [entry, valueOf(entry) === valueOf(first) ? second : first]) : [];
}

function routeProblem({ name, spec }, rule, pointer, message, severity = 'warn') {
  return { ...problem(rule, pointer, message, severity), name, match: spec.match };
}

// ---- Tours and states: checkTours and checkStates have the rules. This file adds only what they do not report.

const TOUR_KEYS = ['id', 'title', 'status', 'steps', 'meta'];
const STEP_KEYS = ['key', 'screen', 'short', 'title', 'text', 'press', 'go'];
const STATE_KEYS = ['id', 'group', 'title', 'when', 'status', 'evidence', 'changes', 'meta'];
const FLAGS = ['invalid', 'show', 'hide', 'disabled', 'loading'];
const TEXTS = ['message', 'text', 'empty'];

// Each message of checkTours and checkStates: its pattern, its rule and the key that it is about. The first match
// wins. A text from the file can be in a message, so the patterns with such a text are first and match to the end.
const TOUR_MESSAGES = [
  [/^"id" is used twice$/, 'tour/duplicate', 'id'],
  [/^"id" /, 'tour/id', 'id'],
  [/^"title" /, 'tour/title', 'title'],
  [/^"status" /, 'tour/status', 'status'],
  [/^"steps" /, 'tour/steps', 'steps'],
  [/^"press" is on more than 1 step$/, 'tour/press-count', 'steps'],
];
const STEP_MESSAGES = [
  [/ is not an annotation (in this file|of screen "[^]*")$/, 'tour/step', 'key'],
  [/^screen "[^]*" has no file$/, 'tour/screen', 'screen'],
  [/^"short" /, 'tour/short', 'short'],
  [/^"title" /, 'tour/step-title', 'title'],
  [/^"go" must be /, 'tour/go', 'go'],
  [/^"go" and "press" /, 'tour/go-press', 'go'],
  [/^"go" needs |needs "go"$/, 'tour/go-order', 'go'],
];
const STATE_MESSAGES = [
  [/^"id" is used twice$/, 'state/duplicate', 'id'],
  [/^"id" /, 'state/id', 'id'],
  [/^"group" /, 'state/group', 'group'],
  [/^"title" /, 'state/title', 'title'],
  [/^"when" /, 'state/when', 'when'],
  [/^"status" /, 'state/status', 'status'],
  [/^"changes" /, 'state/changes', 'changes'],
];
const CHANGE_MESSAGES = [
  [/^unknown change "([^]*)"$/, 'state/unknown-change'],
  [/ is not an annotation in this file$/, 'state/part', 'key'],
  [/^"key" /, 'state/key', 'key'],
  [/^"banner" /, 'state/banner', 'banner'],
  [/^"dialog" /, 'state/dialog', 'dialog'],
  [/^no change given$/, 'state/no-change'],
];

function* toursRules(spec, name, screens) {
  if (!Object.hasOwn(spec, 'tours')) return;
  if (!Array.isArray(spec.tours)) return yield problem('tour/list', ['tours'], '"tours" must be a list');

  // The bar gives a file without "screen" the name of the file. Do the same here.
  const screen = typeof spec.screen === 'string' ? spec.screen : (name ?? 'screen');
  const run = (tours) => checkTours({ ...spec, screen, tours }, screens).problems;

  for (const [i, messages] of messagesByEntry(spec.tours, run)) {
    const tour = spec.tours[i];
    const at = ['tours', i];
    const reported = messages.map((message) => tourProblem(message, tour, at));
    yield* reported;
    yield* notReported(tourShape(tour, at), reported);
  }
}

function tourProblem(message, tour, at) {
  const [, n, rest] = message.match(/^step (\d+): ([^]*)$/) ?? [];
  if (n) return entryProblem('tour', STEP_MESSAGES, rest, message, tour.steps[n - 1], [...at, 'steps', n - 1]);

  const found = entryProblem('tour', TOUR_MESSAGES, message, message, tour, at);
  if (found.rule !== 'tour/press-count') return found;
  const second = tour.steps.flatMap((s, i) => (s?.press === true ? [i] : []))[1];
  return problem(found.rule, [...at, 'steps', second, 'press'], message);
}

function* tourShape(tour, at) {
  if (!isObject(tour)) return;
  yield* unknownKeys(tour, at, TOUR_KEYS);
  yield* lengthRule(tour, 'id', at, 'tour/id', MAX_NAME);
  yield* lengthRule(tour, 'title', at, 'tour/title', 40);
  yield* metaRule(tour, at);

  if (!Array.isArray(tour.steps)) return;
  for (const [i, step] of tour.steps.entries()) if (isObject(step)) yield* stepShape(step, [...at, 'steps', i]);
}

function* stepShape(step, at) {
  yield* unknownKeys(step, at, STEP_KEYS);
  yield* nameRule(step, 'key', at, 'tour/step-key', { required: true });
  yield* nameRule(step, 'screen', at, 'tour/step-screen');
  yield* lengthRule(step, 'short', at, 'tour/short', 12);
  yield* lengthRule(step, 'title', at, 'tour/step-title', 60);
  yield* textRule(step, 'text', at, 'tour/step-text');
  if (Object.hasOwn(step, 'press') && typeof step.press !== 'boolean') yield problem('tour/press', [...at, 'press'], '"press" must be true or false');
}

function* statesRules(spec) {
  if (!Object.hasOwn(spec, 'states')) return;
  if (!Array.isArray(spec.states)) return yield problem('state/list', ['states'], '"states" must be a list');

  const run = (states) => checkStates({ ...spec, states }).problems;

  for (const [i, messages] of messagesByEntry(spec.states.map(readableState), run)) {
    const state = spec.states[i];
    const at = ['states', i];
    const reported = messages.map((message) => stateProblem(message, state, at));
    yield* reported;
    yield* notReported(stateShape(state, at), reported);
  }
}

// checkStates uses "group" as an object key, so a list such as ["errors"] passes and some objects make it throw.
// It also reads the characters of a text as change kinds. Replace these values with values that it rejects clearly.
function readableState(state) {
  if (!isObject(state)) return null;
  const changes = Array.isArray(state.changes) ? state.changes.map((c) => (isObject(c) ? c : {})) : null;
  return { ...state, group: typeof state.group === 'string' ? state.group : null, changes };
}

function stateProblem(message, state, at) {
  const [, n, rest] = message.match(/^change (\d+): ([^]*)$/) ?? [];
  if (n) return entryProblem('state', CHANGE_MESSAGES, rest, message, state.changes[n - 1], [...at, 'changes', n - 1]);
  return entryProblem('state', STATE_MESSAGES, message, message, state, at);
}

function* stateShape(state, at) {
  if (!isObject(state)) return;
  yield* unknownKeys(state, at, STATE_KEYS);
  yield* lengthRule(state, 'id', at, 'state/id', MAX_NAME);
  yield* lengthRule(state, 'title', at, 'state/title', 40);
  yield* lengthRule(state, 'when', at, 'state/when', 80);
  yield* evidenceRules(state, at);
  yield* metaRule(state, at);

  if (!Array.isArray(state.changes)) return;
  for (const [i, change] of state.changes.entries()) if (isObject(change)) yield* changeShape(change, [...at, 'changes', i]);
}

function* changeShape(change, at) {
  yield* nameRule(change, 'key', at, 'state/key');

  for (const flag of FLAGS) {
    if (Object.hasOwn(change, flag) && change[flag] !== true) yield problem('state/flag', [...at, flag], `"${flag}" can only be true. To switch it off, remove the key`);
  }
  for (const text of TEXTS) yield* textRule(change, text, at, 'state/text');

  if (isObject(change.banner)) yield* unknownKeys(change.banner, [...at, 'banner'], ['tone', 'text']);
  if (isObject(change.dialog)) yield* unknownKeys(change.dialog, [...at, 'dialog'], ['title', 'text']);
}

// checkTours and checkStates name an entry by its id, and 2 entries can have the same id. Thus run the check on the
// first entry, then on the first 2, and so on: the new messages are always from the last entry.
function* messagesByEntry(list, run) {
  const clean = !run(list).length;
  let before = 0;

  for (let i = 0; i < list.length; i++) {
    const problems = clean ? [] : run(list.slice(0, i + 1));
    yield [i, problems.slice(before).map((p) => p.message)];
    before = problems.length;
  }
}

function entryProblem(group, table, text, message, entry, at) {
  for (const [pattern, rule, key] of table) {
    const match = text.match(pattern);
    if (!match) continue;

    // The bar counts UTF-16 units, the schema counts characters. An emoji is 2 units and 1 character.
    const limit = text.match(/ is longer than (\d+) characters$/)?.[1];
    if (limit && characters(entry[key]) <= Number(limit)) return problem(`${group}/units`, [...at, key], message);

    const last = key ?? match[1];
    return problem(rule, last === undefined ? at : [...at, last], message);
  }

  // A new message that the table does not have yet.
  return problem(`${group}/other`, at, message);
}

// A shape problem is not necessary when checkTours or checkStates already reports the shape of the same key.
function notReported(shape, reported) {
  const paths = new Set(reported.filter((p) => !CODE_ONLY_RULES.has(p.rule)).map((p) => p.path));
  return [...shape].filter((p) => !paths.has(p.path));
}

// ---- Rules that more than 1 object uses

function* unknownKeys(object, at, known) {
  for (const key of Object.keys(object)) {
    if (!known.includes(key)) yield problem('key/unknown', [...at, key], `Unknown key "${key}". The permitted keys are: ${known.join(', ')}`);
  }
}

function* textRule(object, key, at, rule, { required = false } = {}) {
  if (!Object.hasOwn(object, key)) {
    if (required) yield problem(rule, [...at, key], `"${key}" is missing`);
  } else if (!isText(object[key])) yield problem(rule, [...at, key], `"${key}" must be text that is not empty`);
}

function* nameRule(object, key, at, rule, { required = false } = {}) {
  if (!Object.hasOwn(object, key)) {
    if (required) yield problem(rule, [...at, key], `"${key}" is missing`);
  } else if (!isName(object[key])) {
    yield problem(rule, [...at, key], `"${key}" must use letters, digits, "_" and "-" only, ${MAX_NAME} at most`);
  }
}

function* lengthRule(object, key, at, rule, max) {
  if (typeof object[key] === 'string' && characters(object[key]) > max) {
    yield problem(rule, [...at, key], `"${key}" is longer than ${max} characters, with the spaces at its ends`);
  }
}

function* statusRule(object, at) {
  if (Object.hasOwn(object, 'status') && !STATUSES.includes(object.status)) {
    yield problem('status/value', [...at, 'status'], '"status" must be "verified" or "needs-confirmation"');
  }
}

function* evidenceRules(object, at) {
  const here = [...at, 'evidence'];
  const evidence = Object.hasOwn(object, 'evidence') ? object.evidence : [];
  if (!Array.isArray(evidence)) return yield problem('evidence/format', here, '"evidence" must be a list');

  if (object.status === 'verified' && !evidence.length) {
    yield problem('evidence/missing', here, 'A "verified" entry needs 1 or more evidence entries');
  }
  for (const [i, entry] of evidence.entries()) {
    if (!fits(entry, EVIDENCE)) yield problem('evidence/format', [...here, i], 'Evidence must be "path:line" or "path:line-line", with a relative path');
    else if (evidence.indexOf(entry) < i) yield problem('evidence/format', [...here, i], `"${entry}" is in the list twice`);
  }
}

function* metaRule(object, at) {
  if (Object.hasOwn(object, 'meta') && !isObject(object.meta)) yield problem('meta/shape', [...at, 'meta'], '"meta" must be an object');
}

// ---- Values

function problem(rule, pointer, message, severity = 'error') {
  return { rule, severity, pointer, path: display(pointer), message };
}

// ['annotations', 'add', 'evidence', 0] becomes annotations.add.evidence[0].
function display(pointer) {
  return pointer
    .map((part, i) => {
      if (typeof part === 'number') return `[${part}]`;
      if (!/^[\w$-]+$/.test(part)) return `[${JSON.stringify(part)}]`;
      return i ? `.${part}` : part;
    })
    .join('');
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value) {
  return fits(value, /\S/u);
}

function isName(value) {
  return fits(value, NAME) && value.length <= MAX_NAME;
}

function fits(value, pattern) {
  return typeof value === 'string' && pattern.test(value);
}

function characters(text) {
  return [...text].length;
}

// Each bracket and each quote of a CSS selector has its pair. A backslash removes the meaning of the next character.
function isBalanced(selector) {
  const pairs = { '[': ']', '(': ')' };
  const open = [];
  let quote = '';

  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (c === '\\') i++;
    else if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (pairs[c]) open.push(pairs[c]);
    else if ((c === ']' || c === ')') && open.pop() !== c) return false;
  }
  return !quote && !open.length;
}

// ---- The scanner for locate(). It expects text that JSON.parse accepts. It has no recursion, so deep data is safe.

// JSON.parse keeps the last of 2 equal keys, so the last one wins here too.
function findMember(text, start, key) {
  let found = null;
  let i = skipSpace(text, start + 1);

  while (text[i] === '"') {
    const end = skipString(text, i);
    const value = skipSpace(text, skipSpace(text, end) + 1); // after the colon
    if (JSON.parse(text.slice(i, end)) === key) found = { at: i, value };
    i = nextItem(text, value);
  }
  return found;
}

function findEntry(text, start, index) {
  let i = skipSpace(text, start + 1);

  for (let n = 0; i < text.length && text[i] !== ']'; n++) {
    if (n === index) return { at: i, value: i };
    i = nextItem(text, i);
  }
  return null;
}

// From the start of a value to the start of the next item, or to the closing bracket.
function nextItem(text, value) {
  const i = skipSpace(text, skipValue(text, value));
  return text[i] === ',' ? skipSpace(text, i + 1) : i;
}

function skipValue(text, start) {
  let depth = 0;
  let i = start;

  while (i < text.length) {
    const c = text[i];
    if (c === '"') i = skipString(text, i);
    else if (c === '{' || c === '[') {
      depth++;
      i++;
    } else if (c === '}' || c === ']') {
      depth--;
      i++;
    } else if (depth) i++;
    else while (i < text.length && !/[\s,\]}]/.test(text[i])) i++; // a number, true, false or null

    if (!depth) return i;
  }
  return i;
}

function skipString(text, start) {
  let i = start + 1;
  while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
  return i + 1;
}

function skipSpace(text, start) {
  let i = start;
  while (i < text.length && /\s/.test(text[i])) i++;
  return i;
}
