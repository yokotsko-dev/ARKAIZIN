import { authState, isSignedIn } from './save.js';

const fEl = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
async function fApi(action, body = null) {
  const token = authState.token;
  const res = await fetch(`/api/friends/${action}`, body
    ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, token }) }
    : { headers: { authorization: `Bearer ${token}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Friends service error.');
  return data;
}
export async function friendsScreen(root) {
  if (!isSignedIn()) { root.append(fEl('p', 'Sign in with Google to use Friends.', 'note')); return; }
  root.replaceChildren(fEl('p', 'Manage your ARKAZIN friends and incoming requests.', 'note'));
  const status = fEl('p', '', 'note');
  const add = fEl('section', '', 'prep profile-panel');
  add.append(fEl('h2', 'Add a Friend'));
  const input = Object.assign(document.createElement('input'), { placeholder: 'Player ID — ARK-000123', maxLength: 20, autocomplete: 'off' });
  const search = fEl('button', 'Find Player', 'main');
  const result = fEl('div');
  search.onclick = async () => {
    search.disabled = true; result.replaceChildren();
    try {
      const found = await fApi('search', { playerId: input.value });
      const row = fEl('div', '', 'profile-head');
      if (found.player.picture) { const img = document.createElement('img'); img.src = found.player.picture; img.alt = ''; img.referrerPolicy = 'no-referrer'; row.append(img); }
      row.append(fEl('div', `${found.player.playerName} · ${found.player.playerId}`));
      if (found.relationship === 'none') row.append(fEl('button', 'Send Friend Request', 'main'));
      else row.append(fEl('p', ({ friend: 'Already friends', pending_outgoing: 'Request already sent', pending_incoming: 'This player has already requested you' })[found.relationship], 'note'));
      const action = row.querySelector('button');
      if (action) action.onclick = async () => { action.disabled = true; try { await fApi('request', { playerId: found.player.playerId }); status.textContent = 'Friend request sent.'; await draw(); } catch (e) { status.textContent = e.message; action.disabled = false; } };
      result.replaceChildren(row);
    } catch (e) { result.append(fEl('p', e.message, 'note')); }
    finally { search.disabled = false; }
  };
  add.append(input, search, result);
  root.append(add, status);
  const invitePanel = fEl('section', '', 'prep profile-panel');
  const inviteTitle = fEl('h2', 'Game Invitations');
  const inviteList = fEl('div');
  const refreshInvites = fEl('button', 'Refresh Invitations');
  invitePanel.append(inviteTitle, refreshInvites, inviteList);
  root.append(invitePanel);
  refreshInvites.onclick = loadInvites;
  async function loadInvites() {
    refreshInvites.disabled = true;
    try {
      const res = await fetch('/api/friends/invites', { headers: { authorization: `Bearer ${authState.token}` } });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Could not load invitations.');
      inviteList.replaceChildren();
      if (!data.invites.length) inviteList.append(fEl('p', 'No pending game invitations.', 'note'));
      for (const invite of data.invites) {
        const row = fEl('div', '', 'profile-head');
        row.append(fEl('div', `${invite.player.playerName} invited you to ${invite.mode === 'draft' ? 'a Draft' : 'a Standard'} match · Room ${invite.roomCode}`));
        const accept = fEl('button', 'Join Match', 'main');
        accept.onclick = async () => {
          accept.disabled = true;
          try {
            const joined = await fetch('/api/room/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: invite.roomCode, authToken: authState.token }) });
            const session = await joined.json(); if (!joined.ok) throw new Error(session.error || 'This room is no longer available.');
            await fApi('dismissInvite', { inviteId: invite.id });
            sessionStorage.setItem('room', JSON.stringify(session));
            location.hash = '#online';
          } catch (e) { status.textContent = e.message; accept.disabled = false; }
        };
        const decline = fEl('button', 'Dismiss');
        decline.onclick = async () => { decline.disabled = true; try { await fApi('dismissInvite', { inviteId: invite.id }); await loadInvites(); } catch (e) { status.textContent = e.message; decline.disabled = false; } };
        row.append(accept, decline); inviteList.append(row);
      }
    } catch (e) { inviteList.replaceChildren(fEl('p', e.message, 'note')); }
    finally { refreshInvites.disabled = false; }
  }
  const sections = fEl('div');
  root.append(sections);
  async function draw() {
    const data = await fApi('list');
    const group = (title, items, kind) => {
      const panel = fEl('section', '', 'prep profile-panel');
      panel.append(fEl('h2', `${title} (${items.length})`));
      if (!items.length) panel.append(fEl('p', 'Nothing here yet.', 'note'));
      for (const person of items) {
        const row = fEl('div', '', 'profile-head');
        if (person.picture) { const img = document.createElement('img'); img.src = person.picture; img.alt = ''; img.referrerPolicy = 'no-referrer'; row.append(img); }
        const identity = fEl('div', `${person.playerName}\n${person.playerId}`);
        identity.style.whiteSpace = 'pre-line'; row.append(identity);
        if (kind === 'incoming') {
          const yes = fEl('button', 'Accept', 'main'), no = fEl('button', 'Decline');
          yes.onclick = async () => { yes.disabled = no.disabled = true; try { await fApi('respond', { requestId: person.requestId, accept: true }); await draw(); } catch (e) { status.textContent = e.message; } };
          no.onclick = async () => { yes.disabled = no.disabled = true; try { await fApi('respond', { requestId: person.requestId, accept: false }); await draw(); } catch (e) { status.textContent = e.message; } };
          row.append(yes, no);
        } else if (kind === 'friends') {
          const remove = fEl('button', 'Remove'); remove.onclick = async () => { if (!confirm(`Remove ${person.playerName} from friends?`)) return; remove.disabled = true; try { await fApi('remove', { playerId: person.playerId }); await draw(); } catch (e) { status.textContent = e.message; remove.disabled = false; } }; row.append(remove);
        } else row.append(fEl('span', 'Pending', 'note'));
        panel.append(row);
      }
      return panel;
    };
    sections.replaceChildren(group('Incoming Requests', data.incoming, 'incoming'), group('Friends', data.friends, 'friends'), group('Sent Requests', data.outgoing, 'outgoing'));
  }
  try { await draw(); await loadInvites(); } catch (e) { status.textContent = e.message; }
}
