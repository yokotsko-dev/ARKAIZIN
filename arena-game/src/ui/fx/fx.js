// Phase 2: Card Positioning, Selection Elevation, Pointer Tilt & FLIP Transitions
// Purely presentational layer over battle.js redraws; never alters game state or rules.

import { vfxPlay, vfxCancel, vfxSetPlayback } from './vfx.js';
import { syncNails } from './duo.js';

const boundRoots = new WeakSet();
const activeAnims = new Set();
const activeGhosts = new Set();
const prevSnapshots = new WeakMap();
let fxSpeed = 1, fxPaused = false;

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const coarsePointer = () =>
  typeof matchMedia === 'function' && matchMedia('(hover: none), (pointer: coarse)').matches;

const isVisibleRect = r => r && r.width > 2 && r.height > 2;

function trackAnim(anim, onDone) {
  activeAnims.add(anim);
  try {
    anim.playbackRate = fxSpeed;
    if (fxPaused) anim.pause();
  } catch {}
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    activeAnims.delete(anim);
    try { onDone?.(); } catch {}
  };
  anim.onfinish = finish;
  anim.oncancel = finish;
  return anim;
}

export function fxCancelAll() {
  for (const g of [...activeGhosts]) {
    try { g.cleanup(); } catch {}
  }
  activeGhosts.clear();
  for (const a of [...activeAnims]) {
    try { a.cancel(); } catch {}
  }
  activeAnims.clear();
}

export function fxSetPlayback(root, { speed, paused } = {}) {
  if (Number.isFinite(speed)) fxSpeed = Math.max(0.1, Math.min(3, speed));
  if (typeof paused === 'boolean') fxPaused = paused;
  for (const anim of activeAnims) {
    try {
      anim.playbackRate = fxSpeed;
      if (fxPaused) anim.pause();
      else if (anim.playState === 'paused') anim.play();
    } catch {}
  }
  if (root?.getAnimations) {
    for (const anim of root.getAnimations({ subtree: true })) {
      try {
        anim.playbackRate = fxSpeed;
        if (fxPaused) anim.pause();
        else if (anim.playState === 'paused') anim.play();
      } catch {}
    }
  }
  return vfxSetPlayback({ speed: fxSpeed, paused: fxPaused });
}

export function fxReset(root) {
  fxSpeed = 1;
  fxPaused = false;
  fxCancelAll();
  vfxSetPlayback({ speed: 1, paused: false });
  vfxCancel();
  if (root) prevSnapshots.delete(root);
}

// Delegated pointer tilt & sheen CSS variables (no per-card listener leaks across redraws)
export function fxBindRoot(root) {
  if (!root || boundRoots.has(root)) return;
  boundRoots.add(root);
  let hovered = null;

  const clearCard = el => {
    if (!el) return;
    el.style.removeProperty('--tilt-x');
    el.style.removeProperty('--tilt-y');
    el.style.removeProperty('--gl-x');
    el.style.removeProperty('--gl-y');
    el.classList.remove('fx-hover');
  };

  root.addEventListener('pointermove', e => {
    if (reducedMotion() || coarsePointer()) return;
    const card = e.target.closest?.('.grid.hand .card:not(.dim), .field .unit-cell.mine .card');
    if (card !== hovered) {
      clearCard(hovered);
      hovered = card;
    }
    if (!card || getComputedStyle(card).pointerEvents === 'none') return;
    const r = card.getBoundingClientRect();
    if (!isVisibleRect(r)) return;
    const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
    const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
    card.classList.add('fx-hover');
    card.style.setProperty('--tilt-x', `${(-ny * 9).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${(nx * 10).toFixed(2)}deg`);
    card.style.setProperty('--gl-x', `${((nx + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty('--gl-y', `${((ny + 0.5) * 100).toFixed(1)}%`);
  }, { passive: true });

  root.addEventListener('pointerleave', () => {
    clearCard(hovered);
    hovered = null;
  }, { passive: true });
}

// Capture DOM rects BEFORE root.replaceChildren()
export function fxSnapshot(root, pick, gameActive) {
  fxCancelAll();
  if (!root || !gameActive || !root.querySelector('.field')) {
    prevSnapshots.delete(root);
    return null;
  }

  const hand = new Map();
  for (const el of root.querySelectorAll('.grid.hand .card[data-card-id]')) {
    const r = el.getBoundingClientRect();
    if (!isVisibleRect(r)) continue;
    const tr = getComputedStyle(el).transform;
    hand.set(el.dataset.cardId, {
      rect: r,
      transform: tr && tr !== 'none' ? tr : 'translate3d(0, 0, 0)',
      charId: el.dataset.charId || '',
      selected: el.classList.contains('on'),
      cloneSource: el,
    });
  }

  const board = new Map();
  for (const arenaEl of root.querySelectorAll('.field .arena[data-arena]')) {
    const arenaIdx = arenaEl.dataset.arena;
    for (const unitList of arenaEl.querySelectorAll('.units')) {
      let slotIdx = 0;
      for (const child of unitList.children) {
        if (child.classList.contains('unit-cell') && child.dataset.uid) {
          const card = child.querySelector('.card');
          const r = (card ?? child).getBoundingClientRect();
          if (isVisibleRect(r)) {
            board.set(child.dataset.uid, {
              rect: r,
              arena: arenaIdx,
              slot: slotIdx,
              mine: child.classList.contains('mine'),
              charId: card?.dataset.charId || '',
              selected: !!card?.classList.contains('on'),
              cloneSource: card ?? child,
            });
          }
        }
        slotIdx++;
      }
    }
  }

  const snap = {
    hand,
    board,
    pickCardId: pick?.cardId ?? null,
    pickUid: pick?.uid ?? null,
  };
  prevSnapshots.set(root, snap);
  return snap;
}

// Spawn a 2D fixed-position flight clone between two viewport rects (crosses 2D hand <-> 2.5D board accurately)
function flyGhost(sourceEl, fromRect, toRect, { duration = 340, fromTilt = 0, toTilt = 0, fadeOut = false } = {}, targetCell = null) {
  if (!sourceEl || !isVisibleRect(fromRect) || !isVisibleRect(toRect)) return null;
  const ghost = sourceEl.cloneNode(true);
  ghost.classList.remove('on', 'fx-hover', 'dim', 'spent', 'target', 'ally', 'acting', 'entering', 'moving', 'struck', 'shielding', 'healing', 'debuffed', 'transforming', 'dying');
  ghost.querySelectorAll('.pop, .spawn-ring, .slash, .shield-aura, .awakening-aura, .dmg-prev').forEach(n => n.remove());
  ghost.classList.add('fx-flight');
  ghost.disabled = false;
  ghost.style.position = 'fixed';
  ghost.style.left = '0px';
  ghost.style.top = '0px';
  ghost.style.margin = '0';
  ghost.style.width = `${fromRect.width}px`;
  ghost.style.height = `${fromRect.height}px`;
  ghost.style.zIndex = '90';
  ghost.style.pointerEvents = 'none';
  ghost.style.transformOrigin = 'top left';
  document.body.append(ghost);

  const sx = toRect.width / fromRect.width;
  const sy = toRect.height / fromRect.height;

  if (targetCell) {
    targetCell.style.opacity = '0';
    targetCell.classList.add('fx-travel');
  }

  const entry = {
    cleanup() {
      activeGhosts.delete(entry);
      if (targetCell) {
        targetCell.style.opacity = '';
        targetCell.classList.remove('fx-travel');
      }
      ghost.remove();
    },
  };
  activeGhosts.add(entry);

  const midX = (fromRect.left + toRect.left) / 2;
  const midY = Math.min(fromRect.top, toRect.top) - 24;
  const midScaleX = (1 + sx) / 2 * 1.05;
  const midScaleY = (1 + sy) / 2 * 1.05;
  const midTilt = (fromTilt + toTilt) / 2;

  const frames = fadeOut
    ? [
        { transform: `translate3d(${fromRect.left}px, ${fromRect.top}px, 0) perspective(900px) rotateX(${fromTilt}deg) scale(1, 1)`, opacity: 1 },
        { transform: `translate3d(${toRect.left}px, ${toRect.top}px, 0) perspective(900px) rotateX(${toTilt}deg) scale(${sx}, ${sy})`, opacity: 0 },
      ]
    : [
        { transform: `translate3d(${fromRect.left}px, ${fromRect.top}px, 0) perspective(900px) rotateX(${fromTilt}deg) scale(1, 1)`, opacity: 1 },
        { transform: `translate3d(${midX}px, ${midY}px, 0) perspective(900px) rotateX(${midTilt}deg) scale(${midScaleX}, ${midScaleY})`, opacity: 1, offset: 0.52 },
        { transform: `translate3d(${toRect.left}px, ${toRect.top}px, 0) perspective(900px) rotateX(${toTilt}deg) scale(${sx}, ${sy})`, opacity: 1 },
      ];

  const anim = ghost.animate(frames, {
    duration,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    fill: 'forwards',
  });
  return trackAnim(anim, () => entry.cleanup());
}

// Play WAAPI & FLIP animations AFTER draw(root) rebuilds the DOM
export function fxPlay(root, { pick, frame, view, skip = false } = {}) {
  syncNails(root, view ?? frame?.state);
  // Phase 3 combat VFX: independent overlay (finishes its own tails across redraws); Skip cancels it.
  if (skip) vfxCancel();
  else if (frame) vfxPlay(root, frame);
  const prev = prevSnapshots.get(root);
  if (!root || !prev || skip || reducedMotion()) return;
  if (!root.querySelector('.field')) return;

  const isDesktopTilt = typeof matchMedia === 'function' && matchMedia('(min-width: 961px)').matches;
  const boardTilt = isDesktopTilt ? 14 : 0;

  // Current hand & board elements
  const curHand = new Map();
  for (const el of root.querySelectorAll('.grid.hand .card[data-card-id]')) {
    curHand.set(el.dataset.cardId, el);
  }
  const curBoard = new Map();
  for (const arenaEl of root.querySelectorAll('.field .arena[data-arena]')) {
    const arenaIdx = arenaEl.dataset.arena;
    for (const unitList of arenaEl.querySelectorAll('.units')) {
      let slotIdx = 0;
      for (const child of unitList.children) {
        if (child.classList.contains('unit-cell') && child.dataset.uid) {
          curBoard.set(child.dataset.uid, { cell: child, arena: arenaIdx, slot: slotIdx });
        }
        slotIdx++;
      }
    }
  }

  // Track which vanished hand cards were played onto the board vs discarded
  const vanishedHand = [];
  for (const [id, info] of prev.hand) {
    if (!curHand.has(id)) vanishedHand.push({ id, ...info });
  }
  const consumedHandIds = new Set();

  // 1) HAND: Select rise, Cancel return, Draw enter, and horizontal FLIP slide
  let drawStagger = 0;
  for (const [id, el] of curHand) {
    const r = el.getBoundingClientRect();
    if (!isVisibleRect(r)) continue;
    const old = prev.hand.get(id);
    const isNowSel = pick?.cardId === id;
    const wasSel = prev.pickCardId === id;

    if (!old) {
      // Newly drawn card entering hand
      const anim = el.animate(
        [
          { transform: 'translate3d(42px, 18px, 0) scale(0.88)', opacity: 0 },
          { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
        ],
        {
          duration: 300,
          delay: Math.min(180, drawStagger * 45),
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        }
      );
      drawStagger++;
      trackAnim(anim);
      continue;
    }

    const dx = old.rect.left - r.left;
    const dy = old.rect.top - r.top;

    if (isNowSel && !wasSel) {
      // Card just selected: rise smoothly from old resting rect to CSS .card.on state
      const targetTr = getComputedStyle(el).transform;
      const toTr = targetTr && targetTr !== 'none' ? targetTr : 'translate3d(0, -16px, 0) scale(1.07)';
      const anim = el.animate(
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0) perspective(720px) rotateX(0deg) scale(1)` },
          { transform: toTr },
        ],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      trackAnim(anim);
    } else if (!isNowSel && wasSel) {
      // Card just deselected / canceled: return smoothly to its exact resting position
      const anim = el.animate(
        [
          { transform: `translate3d(${dx}px, ${dy - 14}px, 0) perspective(720px) rotateX(5deg) scale(1.07)` },
          { transform: 'translate3d(0, 0, 0) perspective(720px) rotateX(0deg) scale(1)' },
        ],
        { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      trackAnim(anim);
    } else if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      // Remaining hand cards slide smoothly together when siblings are played/drawn
      const targetTr = getComputedStyle(el).transform;
      const toTr = targetTr && targetTr !== 'none' ? targetTr : 'translate3d(0, 0, 0)';
      const anim = el.animate(
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0)` },
          { transform: toTr },
        ],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      trackAnim(anim);
    }
  }

  // 2) BOARD: Play (Hand -> Arena), Move (Arena -> Arena / Slot shift), and Enemy Play
  for (const [uid, info] of curBoard) {
    const { cell, arena: curArena, slot: curSlot } = info;
    const card = cell.querySelector('.card');
    const targetRect = (card ?? cell).getBoundingClientRect();
    if (!isVisibleRect(targetRect)) continue;
    const old = prev.board.get(uid);

    if (!old) {
      // Newly placed unit on board
      const mine = cell.classList.contains('mine');
      const charId = card?.dataset.charId || '';
      const handMatch = mine
        ? vanishedHand.find(h => !consumedHandIds.has(h.id) && h.charId === charId)
          ?? (frame?.kind === 'play' && frame.side === 0 ? vanishedHand.find(h => !consumedHandIds.has(h.id)) : null)
        : null;

      if (handMatch) {
        consumedHandIds.add(handMatch.id);
        flyGhost(card ?? handMatch.cloneSource, handMatch.rect, targetRect, {
          duration: 340,
          fromTilt: handMatch.selected ? 6 : 0,
          toTilt: boardTilt,
        }, cell);
      } else {
        // Enemy card play or token spawn: gentle settle from slightly above into the 2.5D slot
        const fromRect = {
          left: targetRect.left,
          top: targetRect.top - (mine ? -24 : 30),
          width: targetRect.width * 0.92,
          height: targetRect.height * 0.92,
        };
        fromRect.left += (targetRect.width - fromRect.width) / 2;
        flyGhost(card ?? cell, fromRect, targetRect, {
          duration: 300,
          fromTilt: 0,
          toTilt: boardTilt,
        }, cell);
      }
      continue;
    }

    // Existing unit moved across arenas or shifted slots within its arena
    const movedArena = old.arena !== curArena;
    const shiftedSlot = old.slot !== curSlot;
    if (movedArena || shiftedSlot) {
      flyGhost(card ?? old.cloneSource, old.rect, targetRect, {
        duration: movedArena ? 330 : 220,
        fromTilt: boardTilt,
        toTilt: boardTilt,
      }, cell);
    }
  }

  // 3) DISCARD / REMOVAL: Vanished hand cards not played, and vanished board units
  for (const h of vanishedHand) {
    if (consumedHandIds.has(h.id)) continue;
    const toRect = {
      left: h.rect.left - 34,
      top: h.rect.top + 18,
      width: h.rect.width * 0.86,
      height: h.rect.height * 0.86,
    };
    flyGhost(h.cloneSource, h.rect, toRect, { duration: 260, fromTilt: 0, toTilt: -6, fadeOut: true });
  }

  for (const [uid, old] of prev.board) {
    if (curBoard.has(uid)) continue;
    const toRect = {
      left: old.rect.left + (old.mine ? -22 : 22),
      top: old.rect.top + (old.mine ? 18 : -18),
      width: old.rect.width * 0.85,
      height: old.rect.height * 0.85,
    };
    flyGhost(old.cloneSource, old.rect, toRect, { duration: 280, fromTilt: boardTilt, toTilt: boardTilt, fadeOut: true });
  }
}
