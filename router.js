// Hash routing (SPEC § Routes) so the iPad back-swipe works.
// #/  #/r/<id>  #/order  #/cook/<id>/<n>  #/favs  #/find

export function parse(hash = location.hash) {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [head, a, b] = parts;
  if (head === 'r' && a) return { name: 'recipe', id: a };
  if (head === 'order') return { name: 'order' };
  if (head === 'cook' && a) return { name: 'cook', id: a, step: Math.max(1, parseInt(b, 10) || 1) };
  if (head === 'favs') return { name: 'favs' };
  if (head === 'find') return { name: 'find' };
  return { name: 'home' };
}

export const href = {
  home: () => '#/',
  recipe: (id) => `#/r/${encodeURIComponent(id)}`,
  order: () => '#/order',
  cook: (id, n) => `#/cook/${encodeURIComponent(id)}/${n}`,
  favs: () => '#/favs',
  find: () => '#/find',
};

export function start(onRoute) {
  const run = () => onRoute(parse());
  addEventListener('hashchange', run);
  run();
}

export const go = (h) => {
  location.hash = h;
};
