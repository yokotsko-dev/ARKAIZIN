// Coin toss overlay: shows who starts. The result is decided before; this only animates it.
import { sfxPlay } from './sfx.js';
export const coinFlip = () => (Math.random() < 0.5 ? 0 : 1);
export function coinShow(youStart, done = () => {}) {
  document.querySelector('.coin-veil')?.remove();
  const make = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const veil = make('div', '', 'coin-veil'), coin = make('div', '', 'coin');
  coin.style.setProperty('--end', `${youStart ? 1800 : 1980}deg`); // 5 spins, plus a half turn for the enemy face
  coin.append(make('b', 'YOU', 'you'), make('b', 'FOE', 'foe'));
  veil.append(coin, make('p', youStart ? 'أنت اللي هتبدأ! الخصم ياخد ★★ زيادة' : 'الخصم هيبدأ! أنت تاخد ★★ زيادة'));
  let closed = false;
  const close = () => { if (closed) return; closed = true; clearTimeout(timer); veil.remove(); done(); };
  const timer = setTimeout(close, 3600);
  veil.onclick = close;
  document.body.append(veil);
  sfxPlay('play');
}
