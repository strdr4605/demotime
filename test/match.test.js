import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canonical, filesFor, matchPath, routeOf, winner } from '../src/match.js';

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

// --- Hash routes

test('routeOf: the path, plus the hash when it starts with "#/", without its query string', () => {
  assert.equal(routeOf({ pathname: '/', hash: '#/budget' }), '/#/budget');
  assert.equal(routeOf({ pathname: '/app', hash: '#/orders/7?tab=2' }), '/app#/orders/7');
  assert.equal(routeOf({ pathname: '/', hash: '#/' }), '/#/');
  assert.equal(routeOf({ pathname: '/orders/7', hash: '' }), '/orders/7');
  assert.equal(routeOf({ pathname: '/orders/7', hash: '#top' }), '/orders/7');
  assert.equal(routeOf({ pathname: '/orders/7', hash: '#' }), '/orders/7');
  assert.equal(routeOf({ pathname: '/orders/7' }), '/orders/7');
  assert.equal(routeOf(new URL('http://local/app/?a=1#/garage?b=2')), '/app/#/garage');
  for (const bad of [undefined, {}, { pathname: 7, hash: 7 }]) assert.equal(routeOf(bad), '');
});

test('a pattern with "#" matches only when the path part and the hash part both match', () => {
  assert.deepEqual(matchPath('/#/budget', '/#/budget'), { params: 0 });
  assert.deepEqual(matchPath('/#/budget', '/#/budget/'), { params: 0 });
  assert.deepEqual(matchPath('/#/budget/', '/#/budget'), { params: 0 });
  assert.equal(matchPath('/#/budget', '/#/garage'), null);
  assert.equal(matchPath('/#/budget', '/'), null);
  assert.equal(matchPath('/#/budget', '/app#/budget'), null);
  assert.equal(matchPath('/#/budget', '/budget'), null);
  assert.deepEqual(matchPath('/app#/settings/*', '/app#/settings/a/b'), { params: 1 });
  assert.deepEqual(matchPath('/app/#/settings/*', '/app#/settings/a'), { params: 1 });
  assert.equal(matchPath('/app#/settings/*', '/app#/settings'), null);
  assert.deepEqual(matchPath('/#/orders/:id', '/#/orders/7'), { params: 1 });
  assert.equal(matchPath('/#/orders/:id', '/#/orders'), null);
  assert.deepEqual(matchPath('/shops/:shop#/orders/:id', '/shops/3#/orders/7'), { params: 2 });
  assert.deepEqual(matchPath('/*#/*', '/a/b#/c/d'), { params: 2 });
});

test('a route without a hash route has the hash route "/"', () => {
  assert.deepEqual(matchPath('/#/', '/'), { params: 0 });
  assert.deepEqual(matchPath('/#/', '/#/'), { params: 0 });
  assert.deepEqual(matchPath('/#/', '/#top'), { params: 0 });
  assert.equal(matchPath('/#/', '/#/budget'), null);
  assert.equal(matchPath('/#/:id', '/'), null);
  assert.equal(matchPath('/#/*', '/'), null);
});

test('a pattern without "#" ignores the hash, as before', () => {
  assert.deepEqual(matchPath('/', '/#/budget'), { params: 0 });
  assert.deepEqual(matchPath('/', '/#top'), { params: 0 });
  assert.deepEqual(matchPath('/orders/:id', '/orders/7#/lines/2'), { params: 1 });
  assert.equal(matchPath('/budget', '/#/budget'), null);
  wins('/', ['/', '/*'], '/#/budget');
});

test('the path parts decide first; then a pattern with "#" wins; then the hash parts decide', () => {
  wins('/#/budget', ['/', '/#/budget', '/#/garage'], '/#/budget');
  wins('/#/garage', ['/', '/#/budget', '/#/garage'], '/#/garage');
  wins('/', ['/', '/#/budget', '/#/garage'], '/#/other');
  wins('/', ['/', '/#/budget', '/#/garage'], '/');
  wins('/#/', ['/', '/#/', '/#/budget'], '/');

  // The hash part can have many parameters: a path part with fewer parameters still wins.
  wins('/app#/:a/:b', ['/app#/:a/:b', '/:any#/x/y', '/:any'], '/app#/x/y');
  wins('/app', ['/app', '/:any#/x/y'], '/app#/x/y');
  wins('/:any#/x/y', ['/*', '/:any#/x/y', '/:any'], '/app#/x/y');

  // The same path part: the hash parts compare as path parts do.
  wins('/#/orders/new', ['/#/orders/:id', '/#/orders/new', '/#/:list/:id', '/#/*', '/'], '/#/orders/new');
  wins('/#/orders/:id', ['/#/orders/:id', '/#/orders/new', '/#/:list/:id', '/#/*', '/'], '/#/orders/7');
  wins('/#/a/:x', ['/#/a/*', '/#/a/:x', '/#/:y/b'], '/#/a/b');
  wins('/#/a/:x', ['/#/a/:y', '/#/a/:x'], '/#/a/b');

  // A different text for the same path part is no difference: the hash part still decides.
  wins('/a/:y#/b', ['/a/:x', '/a/:y#/b'], '/a/1#/b');
  wins('/a/:x#/b', ['/a/:x#/b', '/a/:y#/:c'], '/a/1#/b');
});

test('canonical: the hash part is part of the page', () => {
  assert.equal(canonical('/#/budget'), '/#/budget');
  assert.equal(canonical('/#/budget/'), '/#/budget');
  assert.equal(canonical('/app/#/orders/:id/'), '/app#/orders/:');
  assert.equal(canonical('/#/a/:x'), canonical('/#/a/:y'));
  assert.notEqual(canonical('/#/budget'), canonical('/#/garage'));
  assert.notEqual(canonical('/#/budget'), canonical('/budget'));
  assert.notEqual(canonical('/#/'), canonical('/'));
});

test('filesFor: the files of the hash route; a file without "#" shows where no hash pattern matches', () => {
  const specs = [
    { screen: 'shell', match: '/' },
    { screen: 'budget', match: '/#/budget' },
    { screen: 'garage', match: '/#/garage' },
    { screen: 'budget-chart', match: '/#/budget' },
  ];
  assert.deepEqual(filesFor(specs, '/#/budget').map((s) => s.screen), ['budget', 'budget-chart']);
  assert.deepEqual(filesFor(specs, '/#/garage').map((s) => s.screen), ['garage']);
  assert.deepEqual(filesFor(specs, '/#/cars').map((s) => s.screen), ['shell']);
  assert.deepEqual(filesFor(specs, '/').map((s) => s.screen), ['shell']);
  assert.deepEqual(filesFor(specs, '/other#/budget'), []);
});

test('a bad hash pattern matches nothing and never throws', () => {
  for (const bad of ['/#budget', '/#', '#/budget', '/a#/b#/c', '/#/a?x', '/a?x#/b#', '/##/a']) {
    for (const route of ['/', '/a', '/#/budget', '/#budget', '/a#/b', '/a#/b#/c', '/#/a?x', '/#/a', bad]) {
      assert.equal(matchPath(bad, route), null, `${bad} on ${route}`);
      assert.equal(winner([bad, '/*'], route), matchPath('/*', route) ? '/*' : null);
    }
    assert.equal(typeof canonical(bad), 'string');
  }
  // A route that is not from routeOf: the text after "#" is no hash route, or the route is no path.
  assert.deepEqual(matchPath('/a', '/a#top'), { params: 0 });
  assert.equal(matchPath('/a#/b', '/a#b'), null);
  for (const bad of [undefined, null, 7, '', '#/a', 'a#/b']) assert.equal(matchPath('/#/a', bad), null);
});

function wins(expected, patterns, pathname) {
  assert.equal(winner(patterns, pathname), expected);
  assert.equal(winner([...patterns].reverse(), pathname), expected);
}
