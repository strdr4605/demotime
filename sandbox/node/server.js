#!/usr/bin/env node
// The atom app, stack "node": plain Node, pages made on the server, no framework. The specification is ../APP-SPEC.md.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const USERS = { admin: { compact: true }, viewer: { compact: false } };

const NEW_PAGE = `<h1>New item</h1>
<form id="new-form" method="post" action="/items/new">
  <label>Name <input id="name" name="name" required></label>
  <button id="save">Save</button>
</form>
<dialog id="confirm" aria-labelledby="confirm-title">
  <p id="confirm-title">Save this item?</p>
  <button id="confirm-cancel" type="button">Cancel</button>
  <button id="confirm-ok" type="button">Save</button>
</dialog>`;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 4500);
  createApp().listen(port, '127.0.0.1', () => console.log(`atom (node): http://localhost:${port}`));
}

export function createApp() {
  let items = [{ id: 1, name: 'Alpha' }, { id: 2, name: 'Beta' }, { id: 3, name: 'Gamma' }];
  let nextId = 4;

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://local');
    const user = userOf(req);
    const page = (body) => layout({ user, rtl: url.searchParams.get('dir') === 'rtl', body });
    const route = `${req.method} ${url.pathname}`;
    const remove = route.match(/^POST \/items\/(\d+)\/delete$/);

    if (route === 'GET /') return redirect(res, '/items');
    if (route === 'GET /atom.css') return send(res, 200, 'text/css', await readFile(new URL('../atom.css', import.meta.url)));
    if (route === 'GET /items') return send(res, 200, 'text/html', page(itemsPage(items, user, url.searchParams.get('state'))));

    const adminOnly = remove || url.pathname === '/items/new';

    if (adminOnly && user !== 'admin') return send(res, 403, 'text/html', page('<p id="denied" role="alert">You cannot open this page.</p>'));
    if (route === 'GET /items/new') return send(res, 200, 'text/html', page(NEW_PAGE));

    if (route === 'POST /items/new') {
      const name = new URLSearchParams(await bodyOf(req)).get('name')?.trim();
      if (!name) return redirect(res, '/items/new');
      items.push({ id: nextId++, name });
      return redirect(res, '/items');
    }

    if (remove) {
      items = items.filter((item) => item.id !== Number(remove[1]));
      return redirect(res, '/items');
    }

    send(res, 404, 'text/html', page('<p>Page not found.</p>'));
  });
}

function itemsPage(items, user, state) {
  const admin = user === 'admin';
  const shown = state ? [] : items;
  const row = USERS[user].compact
    ? (item) => `<tr class="item"><td>${esc(item.name)}</td><td>${admin ? deleteForm(item) : ''}</td></tr>`
    : (item) => `<li class="item"><span>${esc(item.name)}</span>${admin ? deleteForm(item) : ''}</li>`;
  const tag = USERS[user].compact ? 'table' : 'ul';

  return `<h1>Items</h1>
<a id="add" href="/items/new"${admin ? '' : ' hidden'}>Add item</a>
<${tag} id="items"${shown.length ? '' : ' hidden'}>${shown.map(row).join('')}</${tag}>
<p id="empty"${shown.length || state === 'error' ? ' hidden' : ''}>No items yet.</p>
<p id="error" role="alert"${state === 'error' ? '' : ' hidden'}>The items did not load. Try again.</p>`;
}

function deleteForm(item) {
  return `<form method="post" action="/items/${item.id}/delete"><button class="delete" aria-label="Delete ${esc(item.name)}">Delete</button></form>`;
}

function layout({ user, rtl, body }) {
  const option = (name) => `<option${name === user ? ' selected' : ''}>${name}</option>`;

  return `<!doctype html>
<html lang="en" dir="${rtl ? 'rtl' : 'ltr'}">
<head><meta charset="utf-8"><title>Atom</title><link rel="stylesheet" href="/atom.css"></head>
<body>
<header>
  <button id="sidebar-toggle" type="button" aria-controls="sidebar">Menu</button>
  <strong>Atom</strong>
  <label>User <select id="user">${Object.keys(USERS).map(option).join('')}</select></label>
</header>
<div id="layout">
  <nav id="sidebar">
    <a id="nav-items" href="/items">Items</a>
    <a id="nav-new" href="/items/new"${user === 'admin' ? '' : ' hidden'}>New item</a>
  </nav>
  <main id="main">${body}</main>
</div>
<script>(${client})();</script>
</body>
</html>`;
}

// This function runs in the browser. The layout puts its source into the page.
function client() {
  const sidebar = document.getElementById('sidebar');
  const toggle = document.getElementById('sidebar-toggle');
  const form = document.getElementById('new-form');
  const confirm = document.getElementById('confirm');

  setSidebar(localStorage.getItem('sidebar') !== 'closed');
  toggle.addEventListener('click', () => setSidebar(sidebar.hidden));

  document.getElementById('user').addEventListener('change', (event) => {
    document.cookie = `user=${event.target.value}; path=/`;
    location.reload();
  });

  // Save opens the modal. Only the OK button of the modal sends the form.
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    confirm.showModal();
  });

  document.getElementById('confirm-cancel')?.addEventListener('click', () => confirm.close());
  document.getElementById('confirm-ok')?.addEventListener('click', () => form.submit());

  function setSidebar(open) {
    sidebar.hidden = !open;
    toggle.setAttribute('aria-expanded', open);
    localStorage.setItem('sidebar', open ? 'open' : 'closed');
  }
}

function userOf(req) {
  const name = req.headers.cookie?.match(/(?:^|; )user=(\w+)/)?.[1];
  return Object.hasOwn(USERS, name) ? name : 'admin';
}

async function bodyOf(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body;
}

function redirect(res, location) {
  res.writeHead(303, { location }).end();
}

function send(res, status, type, body) {
  res.writeHead(status, { 'content-type': `${type}; charset=utf-8` }).end(body);
}

function esc(text) {
  return text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}
