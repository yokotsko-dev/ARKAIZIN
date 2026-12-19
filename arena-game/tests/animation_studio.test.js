import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/db.js';
import { characters, arenas } from '../src/data/sample.js';
import {
  STUDIO_CATEGORIES,
  CUSTOM_VFX_CHARACTER_IDS,
  getCharacterAnimations,
  verifyPreviewFrame,
} from '../src/ui/studioCatalog.js';
import { verifyAdminStudioAccess } from '../src/ui/studio.js';
import { vfxSetPlayback, vfxGetPlayback, vfxCancel, vfxOnIdle } from '../src/ui/fx/vfx.js';

test('admin authorization: server rejects non-admin and unauthenticated access to studio config', () => {
  const db = createStore(':memory:');
  try {
    const admin = db.googleLogin({ sub: 'adm', email: 'yokotsko@gmail.com', name: 'Admin' });
    const player = db.googleLogin({ sub: 'usr', email: 'player@example.com', name: 'Player' });

    assert.equal(db.isAdmin(admin.token), true);
    assert.equal(db.isAdmin(player.token), false);
    assert.throws(() => db.adminConfig(''), /Not signed in/);
    assert.throws(() => db.adminConfig('invalid-token'), /Session expired/);
    assert.throws(() => db.adminConfig(player.token), /Admin access required/);

    const cfg = db.adminConfig(admin.token);
    assert.equal(cfg.characters.length, characters.length);
  } finally {
    db.close();
  }
});

test('admin authorization: verifyAdminStudioAccess enforces sign-in, admin flag, and server verification', async () => {
  await assert.rejects(
    () => verifyAdminStudioAccess({ signedIn: () => false, admin: () => true, verifyServer: async () => ({}) }),
    /Sign in/
  );
  await assert.rejects(
    () => verifyAdminStudioAccess({ signedIn: () => true, admin: () => false, verifyServer: async () => ({}) }),
    /Admin access required/
  );
  await assert.rejects(
    () => verifyAdminStudioAccess({
      signedIn: () => true,
      admin: () => true,
      verifyServer: async () => { throw new Error('Admin access required'); },
    }),
    /Admin access required/
  );
  const ok = await verifyAdminStudioAccess({
    signedIn: () => true,
    admin: () => true,
    verifyServer: async () => ({ config: {} }),
  });
  assert.equal(ok, true);
});

test('character selection: all 98 roster characters produce complete 8-category animation catalogs', () => {
  assert.equal(characters.length, 98);
  assert.equal(CUSTOM_VFX_CHARACTER_IDS.size, 43);

  for (const c of characters) {
    const cat = getCharacterAnimations(c);
    assert.equal(cat.character.characterId, c.characterId);
    assert.equal(cat.categories.length, STUDIO_CATEGORIES.length);
    assert.equal(cat.hasCustomRecipes, CUSTOM_VFX_CHARACTER_IDS.has(c.characterId));
    assert.ok(cat.totalCount >= 5, `${c.characterId} should have at least attack, core, defend, hit, ko, enter, move`);

    for (const group of cat.categories) {
      if (group.items.length === 0) {
        assert.ok(group.emptyReason && group.emptyReason.length > 0, `${c.characterId}.${group.id} empty category must explain why`);
      } else {
        for (const item of group.items) {
          assert.ok(item.id && item.name && item.desc);
          assert.ok(['custom', 'elemental'].includes(item.source));
        }
      }
    }
  }
});

test('independent animation previews: every custom recipe triggers cleanly via describe() + planRecipes()', () => {
  let verifiedCustomItems = 0;
  for (const c of characters) {
    const cat = getCharacterAnimations(c);
    for (const group of cat.categories) {
      for (const item of group.items) {
        const seq = item.buildSequence();
        assert.ok(seq.before && seq.after && seq.cmd && seq.frame, `Missing sequence parts for ${item.id}`);
        assert.ok(seq.frame.state?.players?.length === 2);
        if (item.expectedRecipes?.length) {
          verifiedCustomItems++;
          const planned = verifyPreviewFrame(seq.frame).map(r => r.id);
          for (const expectedId of item.expectedRecipes) {
            assert.ok(planned.includes(expectedId), `${item.id} expected recipe "${expectedId}", got [${planned.join(', ')}]`);
          }
        }
      }
    }
  }
  assert.ok(verifiedCustomItems >= 75);
});

test('honest unsupported categories: characters without dedicated animations do not fake them', () => {
  const kaminari = characters.find(c => c.characterId === 'kaminari');
  const kaminariCat = getCharacterAnimations(kaminari);
  const byId = Object.fromEntries(kaminariCat.categories.map(g => [g.id, g]));

  assert.equal(kaminariCat.hasCustomRecipes, false);
  assert.equal(byId.evasion.items.length, 0);
  assert.match(byId.evasion.emptyReason, /No dedicated dodge or evasion/i);
  assert.equal(byId.counter.items.length, 0);
  assert.match(byId.counter.emptyReason, /No dedicated counterattack/i);
  assert.equal(byId.special.items.length, 0);
  assert.match(byId.special.emptyReason, /No dedicated custom special-ability/i);
  assert.ok(!byId.transform.items.some(i => i.id.includes('awaken')), 'Kaminari should not fake a transformation');

  const levi = characters.find(c => c.characterId === 'levi');
  const leviById = Object.fromEntries(getCharacterAnimations(levi).categories.map(g => [g.id, g]));
  assert.ok(leviById.evasion.items.some(i => i.id === 'levi-odm-evasion'));
  assert.equal(leviById.counter.items.length, 0);
  assert.equal(leviById.buffs.items.length, 0);
});

test('isolation: preview frames never mutate source roster/arenas and generate fresh frames for replay', () => {
  const snapshotChars = structuredClone(characters);
  const snapshotArenas = structuredClone(arenas);

  const gojo = characters.find(c => c.characterId === 'gojo');
  const anim = getCharacterAnimations(gojo).categories.find(g => g.id === 'attack').items[0];
  const s1 = anim.buildSequence();
  const s2 = anim.buildSequence();

  assert.notEqual(s1.frame, s2.frame, 'Replay must yield a new frame instance so vfxPlay lastFrame guard allows replay');
  assert.notEqual(s1.before, s1.after);
  assert.deepEqual(characters, snapshotChars);
  assert.deepEqual(arenas, snapshotArenas);
});

test('vfx playback controls clamp speed, expose state, and notify idle listeners on cancel', () => {
  let idleCalls = 0;
  let lastCancelled = null;
  const unsub = vfxOnIdle(({ cancelled }) => { idleCalls++; lastCancelled = cancelled; });
  try {
    vfxSetPlayback({ speed: 0.25 });
    assert.equal(vfxGetPlayback().speed, 0.25);
    vfxSetPlayback({ speed: 99 });
    assert.equal(vfxGetPlayback().speed, 3);
    vfxSetPlayback({ speed: 0.01 });
    assert.equal(vfxGetPlayback().speed, 0.1);
    vfxCancel();
    assert.equal(idleCalls >= 1, true);
    assert.equal(lastCancelled, true);
    vfxSetPlayback({ speed: 1, paused: false });
  } finally {
    unsub();
  }
});
