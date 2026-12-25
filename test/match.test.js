import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canonical, filesFor, matchPath, winner } from '../src/match.js';

test('a fixed path matches itself, with or without the last "/"', () => {
  assert.deepEqual(matchPath('/orders', '/orders'), { params: 0 });
  assert.deepEqual(matchPath('/orders', '/orders/'), { params: 0 });
  assert.deepEqual(matchPath('/orders/', '/orders'), { params: 0 });
  assert.deepEqual(matchPath('/', '/'), { params: 0 });
  assert.equal(matchPath('/', '/orders'), null);
  assert.equal(matchPath('/orders', '/'), null);
  assert.equal(matchPath('/orders', '/orders/1'), null);
});

test('the text of a spec is no regular expression', () => {
  assert.equal(matchPath('/a.c', '/abc'), null);
  assert.deepEqual(matchPath('/a.c', '/a.c'), { params: 0 });
  assert.equal(matchPath('/(a+)+', '/aaaa'), null);
});

test(':name matches exactly one segment', () => {
  assert.deepEqual(matchPath('/orders/:id', '/orders/7'), { params: 1 });
  assert.deepEqual(matchPath('/orders/:id/lines/:line', '/orders/7/lines/2/'), { params: 2 });
  assert.equal(matchPath('/orders/:id', '/orders'), null);
  assert.equal(matchPath('/orders/:id', '/orders/'), null);
  assert.equal(matchPath('/orders/:id', '/orders/7/edit'), null);
  assert.equal(matchPath('/:id', '/'), null);
});

test('a last "*" matches one or more segments; elsewhere it is plain text', () => {
  assert.deepEqual(matchPath('/a/*', '/a/b'), { params: 1 });
  assert.deepEqual(matchPath('/a/*', '/a/b/c'), { params: 1 });
  assert.deepEqual(matchPath('/orders/:id/*', '/orders/7/x/y'), { params: 2 });
  assert.deepEqual(matchPath('/*', '/a/b'), { params: 1 });
  assert.equal(matchPath('/a/*', '/a'), null);
  assert.equal(matchPath('/*', '/'), null);
  assert.equal(matchPath('/a/*/c', '/a/b/c'), null);
});

test('the pattern with the fewest parameters wins, in any order', () => {
  wins('/orders/new', ['/orders/:id', '/orders/new', '/:list/:id', '/*'], '/orders/new');
  wins('/orders/:id', ['/orders/:id', '/orders/new', '/:list/:id'], '/orders/7');
  assert.equal(winner(['/orders/:id'], '/users'), null);
  assert.equal(winner([], '/users'), null);
});

test('a tie: from the left, fixed text wins against ":name", ":name" against "*"', () => {
  wins('/a/:x', ['/a/:x', '/:y/b'], '/a/b');
  wins('/a/:x', ['/a/*', '/a/:x'], '/a/b');
  wins('/a/b/*', ['/a/*', '/a/b/*'], '/a/b/c');
  wins('/a/:x', ['/a/:y', '/a/:x'], '/a/b');
});

test('canonical: no last "/", and no names of parameters', () => {
  assert.equal(canonical('/'), '/');
  assert.equal(canonical('/orders/'), '/orders');
  assert.equal(canonical('/orders/:id/lines/:line'), '/orders/:/lines/:');
  assert.equal(canonical('/orders/:id'), canonical('/orders/:order/'));
  assert.notEqual(canonical('/orders/:id'), canonical('/orders/*'));
});

test('filesFor: all files with the winning pattern, in the given order', () => {
  const specs = [
    { screen: 'orders-b', match: '/orders/:id' },
    { screen: 'any', match: '/*' },
    { screen: 'orders-a', match: '/orders/:id' },
  ];
  assert.deepEqual(filesFor(specs, '/orders/7').map((s) => s.screen), ['orders-b', 'orders-a']);
  assert.deepEqual(filesFor(specs, '/users').map((s) => s.screen), ['any']);
  assert.deepEqual(filesFor(specs, '/'), []);
});

test('a bad pattern matches nothing and never throws', () => {
  for (const bad of [undefined, null, 7, {}, ['/a'], '', 'a', '*']) {
    assert.equal(matchPath(bad, '/a'), null);
    assert.equal(winner([bad, '/a'], '/a'), '/a');
    assert.equal(typeof canonical(bad), 'string');
  }
  assert.deepEqual(filesFor([null, 'text', { match: ['/a'] }, { match: '/a' }], '/a'), [{ match: '/a' }]);
});

function wins(expected, patterns, pathname) {
  assert.equal(winner(patterns, pathname), expected);
  assert.equal(winner([...patterns].reverse(), pathname), expected);
}
