// The atom app, stack "react": React + Vite, client only. A fake API in the browser holds the items.
// The specification is ../../APP-SPEC.md.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../atom.css';

const USERS = { admin: { compact: true }, viewer: { compact: false } };
const SEED = [{ id: 1, name: 'Alpha' }, { id: 2, name: 'Beta' }, { id: 3, name: 'Gamma' }];

createRoot(document.getElementById('root')).render(<App />);

function App() {
  const [route, go] = useRoute();
  const path = route.split('?')[0];
  const [open, setOpen] = useState(localStorage.getItem('sidebar') !== 'closed');
  const user = userOf(document.cookie);
  const admin = user === 'admin';

  useEffect(() => {
    document.documentElement.dir = new URLSearchParams(location.search).get('dir') === 'rtl' ? 'rtl' : 'ltr';
  }, [route]);

  useEffect(() => localStorage.setItem('sidebar', open ? 'open' : 'closed'), [open]);

  return (
    <>
      <header>
        <button id="sidebar-toggle" type="button" aria-controls="sidebar" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
        <strong>Atom</strong>
        <label>User <select id="user" value={user} onChange={(event) => setUser(event.target.value)}>
          {Object.keys(USERS).map((name) => <option key={name}>{name}</option>)}
        </select></label>
      </header>
      <div id="layout">
        <nav id="sidebar" hidden={!open}>
          <Link id="nav-items" href="/items" go={go}>Items</Link>
          <Link id="nav-new" href="/items/new" go={go} hidden={!admin}>New item</Link>
        </nav>
        <main id="main">
          {path === '/items' && <ItemsPage key={route} user={user} go={go} />}
          {path === '/items/new' && (admin ? <NewPage go={go} /> : <p id="denied" role="alert">You cannot open this page.</p>)}
          {path !== '/items' && path !== '/items/new' && <p>Page not found.</p>}
        </main>
      </div>
    </>
  );
}

function ItemsPage({ user, go }) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const admin = user === 'admin';
  const shown = items ?? [];

  useEffect(load, []);

  function load() {
    api.list().then(setItems, () => setFailed(true));
  }

  function deleteForm(item) {
    const remove = (event) => {
      event.preventDefault();
      api.remove(item.id).then(load);
    };

    return admin && <form method="post" action={`/items/${item.id}/delete`} onSubmit={remove}><button className="delete" aria-label={`Delete ${item.name}`}>Delete</button></form>;
  }

  return (
    <>
      <h1>Items</h1>
      <Link id="add" href="/items/new" go={go} hidden={!admin}>Add item</Link>
      {USERS[user].compact ? (
        <table id="items" hidden={!shown.length}>
          {shown.length > 0 && <tbody>{shown.map((item) => <tr className="item" key={item.id}><td>{item.name}</td><td>{deleteForm(item)}</td></tr>)}</tbody>}
        </table>
      ) : (
        <ul id="items" hidden={!shown.length}>
          {shown.map((item) => <li className="item" key={item.id}><span>{item.name}</span>{deleteForm(item)}</li>)}
        </ul>
      )}
      <p id="empty" hidden={!items || items.length > 0}>No items yet.</p>
      <p id="error" role="alert" hidden={!failed}>The items did not load. Try again.</p>
    </>
  );
}

function NewPage({ go }) {
  const name = useRef(null);
  const confirm = useRef(null);

  // Save opens the modal. Only the OK button of the modal saves the item.
  function ask(event) {
    event.preventDefault();
    confirm.current.showModal();
  }

  function save() {
    const value = name.current.value.trim();

    if (value) return api.add(value).then(() => go('/items'));

    // An empty name: clear the field and close the modal, as a new load of the page does in stack "node".
    name.current.value = '';
    confirm.current.close();
  }

  return (
    <>
      <h1>New item</h1>
      <form id="new-form" method="post" action="/items/new" onSubmit={ask}>
        <label>Name <input id="name" name="name" required ref={name} /></label>
        <button id="save">Save</button>
      </form>
      <dialog id="confirm" ref={confirm} aria-labelledby="confirm-title">
        <p id="confirm-title">Save this item?</p>
        <button id="confirm-cancel" type="button" onClick={() => confirm.current.close()}>Cancel</button>
        <button id="confirm-ok" type="button" onClick={save}>Save</button>
      </dialog>
    </>
  );
}

// A link that changes the page without a load. A click with a modifier key goes to the browser.
function Link({ go, href, ...rest }) {
  function follow(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    go(href);
  }

  return <a href={href} onClick={follow} {...rest} />;
}

// The route is the path with the query. Thus a change of only the query also shows the page again.
function useRoute() {
  if (location.pathname === '/') history.replaceState(null, '', '/items');
  const [route, setRoute] = useState(routeNow);

  useEffect(() => {
    const onPop = () => setRoute(routeNow());
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  function go(to) {
    history.pushState(null, '', to);
    setRoute(routeNow());
  }

  return [route, go];
}

function routeNow() {
  return location.pathname + location.search;
}

function userOf(cookie) {
  const name = cookie.match(/(?:^|; )user=(\w+)/)?.[1];
  return Object.hasOwn(USERS, name) ? name : 'admin';
}

function setUser(name) {
  document.cookie = `user=${name}; path=/`;
  location.reload();
}

// The fake API. It keeps the items in sessionStorage: they stay when the page loads again, and a new browser tab starts with the seed.
const api = {
  async list() {
    const state = new URLSearchParams(location.search).get('state');
    if (state === 'error') throw new Error('The items did not load.');
    return state ? [] : read();
  },

  async add(name) {
    const items = read();
    write([...items, { id: Math.max(0, ...items.map((item) => item.id)) + 1, name }]);
  },

  async remove(id) {
    write(read().filter((item) => item.id !== id));
  },
};

function read() {
  return JSON.parse(sessionStorage.getItem('items')) ?? SEED;
}

function write(items) {
  sessionStorage.setItem('items', JSON.stringify(items));
}
