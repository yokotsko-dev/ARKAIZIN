import { authState, isSignedIn, updatePlayerProfile, store } from './save.js';
export function profileScreen(root) {
  const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const user = authState.user;
  if (!isSignedIn() || !user) { root.append(el('p', 'Sign in with Google to view your player profile.', 'note')); return; }
  const panel = el('section', '', 'prep profile-panel'), head = el('div', '', 'profile-head');
  if (user.picture) { const img = document.createElement('img'); img.src = user.picture; img.alt = 'Google profile avatar'; img.referrerPolicy = 'no-referrer'; head.append(img); }
  const identity = el('div');
  identity.append(el('h2', user.playerName || user.displayName || 'Player'), el('p', `Player ID: ${user.playerId}`, 'note'));
  head.append(identity); panel.append(head);
  const form = el('form', '', 'profile-form'), label = el('label', 'Player name (visible in your profile)');
  const input = Object.assign(document.createElement('input'), { type: 'text', value: user.playerName || user.displayName || '', minLength: 2, maxLength: 20, autocomplete: 'nickname' });
  label.append(input); const save = el('button', 'Save player name', 'main'); save.type = 'submit'; const status = el('p', '', 'note');
  form.append(label, save, status);
  form.onsubmit = async event => { event.preventDefault(); save.disabled = true; status.textContent = 'Saving…';
    try { const updated = await updatePlayerProfile(input.value); identity.replaceChildren(el('h2', updated.playerName), el('p', `Player ID: ${updated.playerId}`, 'note')); status.textContent = 'Player name saved.'; }
    catch (e) { status.textContent = e.message || 'Could not save your profile.'; } finally { save.disabled = false; }
  };
  panel.append(form);
  const privateBox = el('div', '', 'profile-private');
  privateBox.append(el('h3', 'Private account details'), el('p', `Google email: ${user.email}`, 'note'), el('p', `Account created: ${user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}`, 'note'), el('p', `Collection: ${store.data.owned.length} fighters · Tickets: ${store.data.tickets} · Shards: ${store.data.shards ?? 0}`, 'note'), el('p', 'Your Google email is private and is not shown as your player name.', 'note'));
  panel.append(privateBox); root.append(panel);
}
