#!/usr/bin/env node
// The bin. Old Node versions must be able to read this file: no static import of project files, and no new syntax.
const [major, minor] = process.versions.node.split('.').map(Number);

if (major < 22 || (major === 22 && minor < 1)) {
  console.error(`demotime: Node.js 22.1 or newer is necessary. This is ${process.version} (${process.execPath}).`);
  process.exit(3);
}

const { main } = await import('./cli/main.js');

process.exitCode = await main(process.argv.slice(2));
