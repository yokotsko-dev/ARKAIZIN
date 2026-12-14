import { authState, isSignedIn, googleSignIn, logoutAccount } from './save.js';

let googleScriptPromise;
function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!googleScriptPromise) googleScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-google-identity]');
    if (existing) {
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', reject, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleIdentity = 'true';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Could not load Google Sign-In. Check your internet connection.'));
    document.head.append(script);
  });
  return googleScriptPromise;
}

export function accountBox(root, onDone, opts = {}) {
  const acEl = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const box = acEl('div', '', 'prep');
  let err = '';
  let busy = false;
  const draw = async () => {
    box.replaceChildren(acEl('h2', opts.welcome ? 'Welcome to ARKAZIN' : 'Account & Cloud Save'));
    if (isSignedIn()) {
      const label = authState.user?.displayName || authState.user?.email || 'Google Player';
      box.append(
        acEl('p', `Signed in with Google as ${label}. Your collection, tickets, shards, decks, and PvE progress are saved to your account.`, 'note'),
        Object.assign(acEl('button', 'Sign out'), { onclick: async () => { await logoutAccount(); onDone?.('logout'); draw(); } })
      );
      return;
    }
    box.append(acEl('p', opts.welcome
      ? 'Sign in with your Google account to create a player account, save your collection and progress online, and play with friends.'
      : 'Google account sign-in keeps your collection and progress synchronized. Guest Mode remains available for local offline play.', 'note'));
    const buttonHost = acEl('div', '', 'google-signin-host');
    buttonHost.style.minHeight = '44px';
    box.append(buttonHost);
    try {
      const configResponse = await fetch('/api/config', { cache: 'no-store' });
      const config = await configResponse.json();
      if (!config.googleClientId) {
        box.append(acEl('p', 'Google Sign-In is not configured yet. The server needs GOOGLE_CLIENT_ID before Google login can be enabled.', 'note'));
      } else {
        await loadGoogleIdentity();
        if (!box.isConnected && root.isConnected) return;
        window.google.accounts.id.initialize({
          client_id: config.googleClientId,
          callback: async response => {
            if (busy) return;
            busy = true;
            err = '';
            drawStatus();
            try { await googleSignIn(response.credential); onDone?.('google'); }
            catch (e) { err = e.message || 'Google sign-in failed.'; }
            finally { busy = false; draw(); }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        window.google.accounts.id.renderButton(buttonHost, { theme: 'filled_black', size: 'large', shape: 'rect', text: 'continue_with', width: 260 });
      }
    } catch (e) {
      err = e.message || 'Google Sign-In could not be initialized.';
    }
    if (err) box.append(acEl('p', err, 'note'));
  };
  const drawStatus = () => {
    box.querySelectorAll('button').forEach(b => { b.disabled = busy; });
    if (busy) box.append(acEl('p', 'Signing in securely with Google…', 'note'));
  };
  draw();
  root.append(box);
}

export async function artScreen(root) {
  const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  accountBox(root);
  try {
    const s = await (await fetch('art-status')).json();
    const found = s.items.filter(i => i.file).length;
    const imgSec = el('details', '', 'set-sec');
    imgSec.open = true;
    imgSec.append(el('summary', `Custom Images: ${found} of ${s.items.length} assigned`));
    const imgList = el('div', '', 'set-list');
    for (const i of s.items) imgList.append(el('div', `${i.name}: ${i.file ? i.file : `Missing (${i.id}.png)`}`, `set-item${i.file ? ' ok' : ''}`));
    imgSec.append(imgList, el('p', `Folders: ${s.folders.join(' | ')}`, 'note'));
    if (s.unmatched.length) imgSec.append(el('p', `Unmatched: ${s.unmatched.join(', ')}`, 'note'));
    root.append(imgSec);

    const aud = await (await fetch('audio-status')).json().catch(() => null);
    if (aud) {
      const totalSlots = aud.items.length * 3;
      const foundVoices = aud.items.reduce((sum, i) => sum + (i.enter ? 1 : 0) + (i.attack ? 1 : 0) + (i.defend ? 1 : 0), 0);
      const audSec = el('details', '', 'set-sec');
      audSec.open = foundVoices > 0;
      audSec.append(el('summary', `Character Voice Lines: ${foundVoices} of ${totalSlots} assigned`));
      audSec.append(el('p', 'Put .mp3/.wav/.ogg/.m4a files in ../my-audio/characters/ named like yuji_enter.mp3, yuji_attack.mp3, yuji_defend.mp3 (or subfolder yuji/attack.mp3).', 'note'));
      const audList = el('div', '', 'set-list');
      for (const i of aud.items) {
        if (i.enter || i.attack || i.defend) {
          audList.append(el('div', `${i.name}: enter [${i.enter ?? '—'}] · attack [${i.attack ?? '—'}] · defend [${i.defend ?? '—'}]`, 'set-item ok'));
        }
      }
      if (audList.childNodes.length) audSec.append(audList);
      audSec.append(el('p', `Folders: ${aud.folders.join(' | ')}`, 'note'));
      if (aud.unmatched.length) audSec.append(el('p', `Audio not recognised: ${aud.unmatched.join(', ')}`, 'note'));
      root.append(audSec);
    }
  } catch { root.append(el('p', 'Image & audio status needs the local server (Play Three Gates.bat).')); }
}
