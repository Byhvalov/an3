const $ = selector => document.querySelector(selector);
function element(tag, value = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

const api = 'https://jsonplaceholder.typicode.com/posts';
const list = $('#posts');
const form = $('#form');
const publish = $('#publish');
const store = 'favorites-feed';
const favorites = new Set(JSON.parse(localStorage.getItem(store) || '[]'));
let posts = [];
let localId = 0;

function setFavorite(button, active) {
  button.classList.toggle('active', active);
  button.textContent = active ? '★ В избранном' : 'В избранное';
  button.setAttribute('aria-pressed', active);
}

function drawPost(post) {
  const card = element('article', '', 'card');
  card.dataset.id = post.key;
  const actions = element('div', '', 'row');
  const favorite = element('button', '', 'secondary');
  const del = element('button', 'Удалить', 'secondary');
  favorite.dataset.action = 'favorite';
  del.dataset.action = 'delete';
  favorite.dataset.id = del.dataset.id = post.key;
  setFavorite(favorite, favorites.has(post.key));
  actions.append(...[favorite, del]);
  card.append(element('h3', post.title), element('p', post.body), actions);
  return card;
}

function renderPosts() {
  list.replaceChildren(...posts.map(drawPost));
}
function showPublished(post) {
  posts.unshift(post);
  list.prepend(drawPost(post));
}
function hidePost(key) {
  posts = posts.filter(post => post.key !== key);
  list.querySelector('[data-id="' + key + '"]').remove();
}

async function load() {
  $('#status').textContent = 'Загрузка...';
  publish.disabled = true;
  try {
    const response = await fetch(api + '?_limit=10');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    posts = (await response.json()).map(post => ({ ...post, key: String(post.id) }));
    renderPosts();
  } catch (error) {
    $('#error').textContent = 'Не удалось получить публикации: ' + error.message;
  } finally {
    $('#status').textContent = '';
    publish.disabled = false;
  }
}

function validate(field, minimum) {
  const value = field.value.trim();
  const valid = value.length >= minimum;
  $('#' + field.id + '-error').textContent = valid ? '' : 'Введите минимум ' + minimum + ' символов.';
  field.classList.toggle('invalid', !valid);
  return value;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (publish.disabled) return;
  const title = validate($('#title'), 3);
  const body = validate($('#body'), 10);
  if (title.length < 3 || body.length < 10) return;
  $('#error').textContent = '';
  publish.disabled = true;
  try {
    const response = await fetch(api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, body, userId: 1 })
    });
    if (response.status !== 201) throw new Error('HTTP ' + response.status);
    const post = await response.json();
    showPublished({ ...post, key: 'local-' + (++localId) });
    form.reset();
  } catch (error) {
    $('#error').textContent = 'Публикация не добавлена: ' + error.message;
  } finally {
    publish.disabled = false;
  }
});

list.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id: key } = button.dataset;
  if (action === 'favorite') {
    if (favorites.has(key)) favorites.delete(key);
    else favorites.add(key);
    setFavorite(button, favorites.has(key));
    localStorage.setItem(store, JSON.stringify([...favorites].filter(id => !id.startsWith('local-'))));
    return;
  }
  const post = posts.find(item => item.key === key);
  if (!post || post.deleting) return;
  post.deleting = true;
  button.disabled = true;
  $('#error').textContent = '';
  try {
    const response = await fetch(api + '/' + post.id, { method: 'DELETE' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    favorites.delete(key);
    localStorage.setItem(store, JSON.stringify([...favorites].filter(id => !id.startsWith('local-'))));
    hidePost(key);
  } catch (error) {
    $('#error').textContent = 'Не удалось удалить запись: ' + error.message;
  } finally {
    post.deleting = false;
    button.disabled = false;
  }
});
load();
