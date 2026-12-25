// demotime skill: prints the skill file for coding agents. It writes no files and needs no .demotime folder.
import { readFile } from 'node:fs/promises';
import { EXIT } from './errors.js';

const SKILL = new URL('../../skills/demotime/SKILL.md', import.meta.url);

export const usage = `usage: demotime skill

Prints skills/demotime/SKILL.md of this package: the rules for a coding agent that writes notes.
Writes no files. "demotime --skill" does the same.
`;

export const options = {};

/**
 * @param {{}} _flags
 * @param {string[]} _names
 * @param {import('./main.js').Io} io
 * @returns {Promise<number>}
 */
export async function run(_flags, _names, io) {
  io.stdout.write(await readFile(SKILL, 'utf8'));

  return EXIT.OK;
}
