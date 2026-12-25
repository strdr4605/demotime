// JSON.parse with a position in each error. The messages of V8 have a position for some errors only, and they can
// quote parts of the file with line breaks.

const SPACE = /[ \t\r\n]*/y;
const NUMBER = /-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/y;
const WORD = /true|false|null/y;
const STRING_CHARS = /(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*/y;

/** The text is not JSON. `line` and `column` start at 1. */
export class JsonError extends Error {
  /**
   * @param {string} message
   * @param {{ line: number, column: number }} position
   */
  constructor(message, { line, column }) {
    super(message);
    this.line = line;
    this.column = column;
  }
}

/**
 * @param {string} text
 * @returns {unknown}
 * @throws {JsonError}
 */
export function parseJson(text) {
  // A byte order mark is not a part of the text. The browser removes it too.
  const clean = text.replace(/^\uFEFF/, '');

  try {
    return JSON.parse(clean);
  } catch (err) {
    const { offset, message } = findError(clean) ?? errorOfEngine(clean, err);
    throw new JsonError(`not valid JSON: ${message}`, positionOf(clean, offset));
  }
}

function positionOf(text, offset) {
  const before = text.slice(0, offset).split('\n');
  return { line: before.length, column: before.at(-1).length + 1 };
}

// The error of JSON.parse itself. Its message has a position for some errors only.
function errorOfEngine(text, { message }) {
  const [, position] = message.match(/ at position (\d+)/) ?? [];
  const offset = message.includes('end of JSON input') ? text.length : Number(position ?? 0);

  return { offset, message: message.replace(/\s+/g, ' ') };
}

// Reads the text again, only to find the first place that is not JSON. Gives nothing when it cannot find the place.
function findError(text) {
  let at = 0;

  try {
    value();
    skip(SPACE);
    if (at < text.length) stop('unexpected text after the end of the JSON value');
  } catch (err) {
    // Too many nested levels for this reader. JSON.parse has no such limit.
    if (err instanceof RangeError) return undefined;
    if (err instanceof Error) throw err;
    return err;
  }

  function value() {
    skip(SPACE);

    if (text[at] === '{') return list('}', member);
    if (text[at] === '[') return list(']', value);
    if (text[at] === '"') return string();
    if (!skip(NUMBER) && !skip(WORD)) stop('expected a value');
  }

  function member() {
    skip(SPACE);
    if (text[at] !== '"') stop('expected a key in double quotes');
    string();

    skip(SPACE);
    if (text[at] !== ':') stop('expected ":" after the key');
    at += 1;

    value();
  }

  function list(end, item) {
    at += 1;
    skip(SPACE);

    if (text[at] === end) {
      at += 1;
      return;
    }

    while (true) {
      item();
      skip(SPACE);

      if (text[at] === end) break;
      if (text[at] !== ',') stop(`expected "," or "${end}"`);

      const comma = at;
      at += 1;
      skip(SPACE);

      if (text[at] === end) {
        at = comma;
        stop(`a comma before "${end}" is not permitted`);
      }
    }

    at += 1;
  }

  function string() {
    const start = at;
    at += 1;
    skip(STRING_CHARS);

    if (text[at] === '"') {
      at += 1;
      return;
    }

    if (text[at] === '\\') stop('bad escape in the string');

    // The start of an open string says more than its end.
    if (at >= text.length || text[at] === '\n' || text[at] === '\r') {
      at = start;
      stop('the string has no closing quote on its line');
    }

    stop('a control character in a string needs an escape');
  }

  function skip(pattern) {
    pattern.lastIndex = at;
    const length = pattern.exec(text)?.[0].length ?? 0;
    at += length;

    return length > 0;
  }

  function stop(message) {
    throw { offset: at, message: at >= text.length ? `${message}, but the file ends` : message };
  }
}
