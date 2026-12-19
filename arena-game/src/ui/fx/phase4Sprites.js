// Procedural offscreen Cel Sprite-Sheet Baker for Phase 4 Hybrid Characters
// Bakes multi-frame inkwork/cel sheets lazily per character (no network requests, graceful null in non-DOM tests).

const TAU = Math.PI * 2;
const INK = '#0a070c';
const cache = Object.create(null);

function mkCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function get2d(sheet) {
  if (!sheet) return null;
  const ctx = sheet.getContext('2d');
  if (!ctx || typeof ctx.createLinearGradient !== 'function') return null;
  return ctx;
}

// ---------- 1) ZENITSU AGATSUMA: Thunder Breathing Cel Sheets ----------
function bakeZenitsuBoltSheet() {
  const fw = 220, fh = 220, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);

    // Jagged expanding Thunder Breathing crescent with branching forks
    const spread = 0.72 + p * 0.42;
    const thickness = Math.max(2.5, (1 - p * 0.75) * 20);
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const a = -1.6 + t * 3.2;
      const jit = ((i + f) % 2 ? 1 : -1) * (10 + (1 - p) * 8);
      const r = 64 * spread + jit;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const drawPoly = (color, lw) => {
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    };
    ctx.globalAlpha = 1 - p * 0.78;
    drawPoly(INK, thickness + 5);
    drawPoly('#ffcf33', thickness + 1);
    drawPoly('#4ee6ff', thickness * 0.55);
    drawPoly('#ffffff', Math.max(1.8, thickness * 0.28));

    // Radial micro-forks splitting off corners
    for (let k = 1; k < pts.length - 1; k += 2) {
      const [bx, by] = pts[k];
      const ang = Math.atan2(by, bx) + ((k % 4 === 1) ? 0.42 : -0.38);
      const len = (1 - p * 0.7) * 28;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ang) * len * 0.55 + 4, by + Math.sin(ang) * len * 0.55 - 4);
      ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
      ctx.strokeStyle = '#6cf0ff';
      ctx.lineWidth = 2.4 * (1 - p * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeZenitsuKatanaSheet() {
  const fw = 196, fh = 84, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + 34, fh / 2);

    // Drawn blade length snaps out smoothly, then flashes bright yellow-gold crest
    const ext = Math.min(1, 0.35 + p * 0.95);
    const bladeLen = 132 * ext;

    // Hilt + golden flower-shaped tsuba (handguard)
    ctx.fillStyle = '#181822';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.rect(-24, -4, 24, 8);
    ctx.fill(); ctx.stroke();

    // Tsuba guard (gold diamond gear)
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.ellipse(2, 0, 5, 13, 0, 0, TAU);
    ctx.fill(); ctx.stroke();

    // Curved black-steel & gold-lightning katana blade
    const grad = ctx.createLinearGradient(4, -8, bladeLen, 6);
    grad.addColorStop(0, '#161b26');
    grad.addColorStop(0.65, '#ffe066');
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.quadraticCurveTo(bladeLen * 0.6, -7, bladeLen, -2);
    ctx.lineTo(bladeLen + 8, 1);
    ctx.quadraticCurveTo(bladeLen * 0.6, 5, 4, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Signature gold lightning zig-zag etched down blade core
    ctx.beginPath();
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const lx = 10 + (bladeLen - 16) * (i / steps);
      const ly = ((i + f) % 2 ? -2.2 : 1.8);
      i ? ctx.lineTo(lx, ly) : ctx.moveTo(lx, ly);
    }
    ctx.strokeStyle = '#fff59e';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Traveling specular glint along the edge
    const gx = 12 + ((p * 1.3) % 1) * bladeLen * 0.88;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.moveTo(gx, -14); ctx.lineTo(gx + 3, -3); ctx.lineTo(gx + 14, 0);
    ctx.lineTo(gx + 3, 3); ctx.lineTo(gx, 14); ctx.lineTo(gx - 3, 3);
    ctx.lineTo(gx - 14, 0); ctx.lineTo(gx - 3, -3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeZenitsuImpactSheet() {
  const fw = 240, fh = 240, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = 1 - p * 0.72;

    const rays = 14;
    ctx.fillStyle = f % 2 === 0 ? INK : '#fff6a6';
    ctx.strokeStyle = '#4be3ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < rays * 2; i++) {
      const a = (i / (rays * 2)) * TAU + f * 0.22;
      const r = i % 2 === 0 ? (92 + p * 22) : (16 + p * 12);
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, 24 * (1 - p * 0.65)), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// ---------- 2) RYOMEN SUKUNA: Dismantle / Malevolent Shrine Cel Sheets ----------
function bakeSukunaCleaveSheet() {
  const fw = 220, fh = 220, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = 1 - p * 0.72;

    // Intersecting razor-sharp Dismantle spatial arcs: black-ink core rimmed with arterial crimson & chalk-white edge
    const r = 68 + p * 26;
    const sweep = (ang, w, len) => {
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -w * 1.4, len, 0);
      ctx.quadraticCurveTo(0, w * 0.4, -len, 0);
      ctx.closePath();
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.strokeStyle = '#ff1a35';
      ctx.lineWidth = Math.max(1.5, 4.5 * (1 - p * 0.6));
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-len * 0.85, 0);
      ctx.quadraticCurveTo(0, -w * 0.55, len * 0.85, 0);
      ctx.strokeStyle = '#fff5f7';
      ctx.lineWidth = Math.max(1, 2.4 * (1 - p * 0.7));
      ctx.stroke();
      ctx.restore();
    };
    const twist = p * 0.25;
    sweep(-0.68 + twist, 18 * (1 - p * 0.5), r);
    sweep(0.72 - twist, 14 * (1 - p * 0.5), r * 0.88);
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeSukunaShrineSheet() {
  const fw = 220, fh = 200, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh - 26);
    const rise = Math.min(1, 0.35 + p * 0.9);
    const alpha = p < 0.75 ? 1 : (1 - p) / 0.25;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.scale(1, rise);

    // Malevolent crimson aura behind torii shrine gates
    const grad = ctx.createRadialGradient(0, -74, 8, 0, -74, 92);
    grad.addColorStop(0, 'rgba(220, 14, 42, 0.72)');
    grad.addColorStop(0.55, 'rgba(95, 4, 18, 0.42)');
    grad.addColorStop(1, 'rgba(10, 2, 6, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, -74, 92, 0, TAU); ctx.fill();

    // Swept shrine roof kasagi beam & pillars in ink + blood-red highlight
    ctx.fillStyle = INK;
    ctx.strokeStyle = '#ff2942';
    ctx.lineWidth = 2.4;

    // Pillars
    for (const x of [-44, 44]) {
      ctx.beginPath();
      ctx.rect(x - 7, -118, 14, 118);
      ctx.fill(); ctx.stroke();
    }
    // Lower tie beam (nuki)
    ctx.beginPath(); ctx.rect(-62, -96, 124, 10); ctx.fill(); ctx.stroke();
    // Upper curved torii roof crown (kasagi) with horned finials
    ctx.beginPath();
    ctx.moveTo(-88, -134);
    ctx.quadraticCurveTo(0, -114, 88, -134);
    ctx.lineTo(80, -116);
    ctx.quadraticCurveTo(0, -104, -80, -116);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Center demonic skull crest beneath top beam
    ctx.fillStyle = '#e81934';
    ctx.beginPath();
    ctx.moveTo(0, -114); ctx.lineTo(13, -98); ctx.lineTo(7, -82); ctx.lineTo(-7, -82); ctx.lineTo(-13, -98);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeSukunaSpiderwebSheet() {
  const fw = 220, fh = 220, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = 1 - p * 0.7;

    // Expanding spatial fracture spiderweb
    const rad = 32 + p * 68;
    ctx.strokeStyle = f % 2 === 0 ? '#ffffff' : '#ff223d';
    ctx.lineWidth = Math.max(1.2, 3.2 * (1 - p * 0.6));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); ctx.stroke();
    }
    for (const ringR of [rad * 0.38, rad * 0.72]) {
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * TAU + 0.2;
        i ? ctx.lineTo(Math.cos(a) * ringR, Math.sin(a) * ringR) : ctx.moveTo(Math.cos(a) * ringR, Math.sin(a) * ringR);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// ---------- 3) KENPACHI ZARAKI: Nozarashi Broadsword & Skull Reiatsu Cel Sheets ----------
function bakeKenpachiSwordSheet() {
  const fw = 210, fh = 96, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + 34, fh / 2);

    // Cloth-wrapped hilt & heavy chipped Nozarashi zanpakuto blade
    ctx.fillStyle = '#e8dfd1';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.rect(-28, -5, 30, 10); ctx.fill(); ctx.stroke();

    // Heavy rectangular tsuba guard
    ctx.fillStyle = '#383028';
    ctx.beginPath(); ctx.rect(2, -16, 8, 32); ctx.fill(); ctx.stroke();

    // Towering chipped broadsword body with jagged notches along cutting edge
    const len = 148;
    const grad = ctx.createLinearGradient(10, -14, len, 12);
    grad.addColorStop(0, '#505862');
    grad.addColorStop(0.55, '#c2ccd6');
    grad.addColorStop(1, '#fff2b8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(10, -11);
    ctx.lineTo(44, -12); ctx.lineTo(50, -5); ctx.lineTo(56, -13);
    ctx.lineTo(86, -14); ctx.lineTo(93, -6); ctx.lineTo(100, -15);
    ctx.lineTo(132, -15); ctx.lineTo(len + 10, -4);
    ctx.lineTo(len, 10);
    ctx.lineTo(10, 9);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Trailing golden reiatsu flame-edge pulsing with frame index
    ctx.strokeStyle = `rgba(255, 200, 65, ${(0.95 - p * 0.45).toFixed(2)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(14, -15);
    ctx.quadraticCurveTo(len * 0.55, -24 - Math.sin(p * Math.PI) * 8, len + 12, -5);
    ctx.stroke();

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeKenpachiSmearSheet() {
  const fw = 240, fh = 240, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = 1 - p * 0.72;

    const r = 74 + p * 24;
    const thick = Math.max(8, 36 * (1 - p * 0.65));
    ctx.rotate(-0.35 + p * 0.35);
    ctx.beginPath();
    ctx.arc(0, 0, r, -1.65, 1.35);
    ctx.arc(0, 0, Math.max(8, r - thick), 1.35, -1.65, true);
    ctx.closePath();
    ctx.fillStyle = '#ffaa1d';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Jagged inner blazing core
    ctx.beginPath();
    ctx.arc(0, 0, r - thick * 0.25, -1.4, 1.1);
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = Math.max(2, thick * 0.3);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeKenpachiReiatsuSheet() {
  const fw = 220, fh = 240, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh - 22);
    ctx.globalAlpha = p < 0.75 ? 0.94 : (1 - p) / 0.25;

    // Towering roaring golden flame pillar + menacing skull silhouette inside pressure column
    const rise = 0.55 + Math.sin(p * Math.PI) * 0.48;
    ctx.fillStyle = 'rgba(255, 168, 28, 0.78)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-48, 0);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const w = (1 - t * 0.55) * 52 + ((i + f) % 2 ? 12 : -8);
      ctx.lineTo(-w, -t * 190 * rise);
    }
    ctx.lineTo(0, -210 * rise);
    for (let i = 8; i >= 0; i--) {
      const t = i / 8;
      const w = (1 - t * 0.55) * 52 + ((i + f) % 2 ? -8 : 12);
      ctx.lineTo(w, -t * 190 * rise);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jagged angular Bleach demon/shinigami skull inside roaring flame column
    const sy = -114 * rise;
    ctx.fillStyle = '#fff0b3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, sy - 30);
    ctx.lineTo(24, sy - 16);
    ctx.lineTo(30, sy + 2);
    ctx.lineTo(18, sy + 14);
    ctx.lineTo(15, sy + 28);
    ctx.lineTo(6, sy + 20);
    ctx.lineTo(0, sy + 29);
    ctx.lineTo(-6, sy + 20);
    ctx.lineTo(-15, sy + 28);
    ctx.lineTo(-18, sy + 14);
    ctx.lineTo(-30, sy + 2);
    ctx.lineTo(-24, sy - 16);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Sharp slanted menacing eye sockets + nasal cleft
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-20, sy - 8); ctx.lineTo(-5, sy - 2); ctx.lineTo(-12, sy + 7); ctx.lineTo(-22, sy + 2); ctx.closePath();
    ctx.moveTo(20, sy - 8); ctx.lineTo(5, sy - 2); ctx.lineTo(12, sy + 7); ctx.lineTo(22, sy + 2); ctx.closePath();
    ctx.moveTo(0, sy + 4); ctx.lineTo(-4, sy + 14); ctx.lineTo(4, sy + 14); ctx.closePath();
    ctx.fill();

    // Twin razor-white eye glints & jagged jaw cracks
    ctx.fillStyle = '#ff3d1f';
    ctx.beginPath();
    ctx.arc(-13, sy - 1, 2.6, 0, TAU);
    ctx.arc(13, sy - 1, 2.6, 0, TAU);
    ctx.fill();

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// ---------- 4) GAARA: Living Sand Vortex, Sand Coffin & Autonomous Sand Wave Cel Sheets ----------
function bakeGaaraSwirlSheet() {
  const fw = 210, fh = 210, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = 1 - p * 0.6;
    ctx.rotate(p * 1.4);

    // Interlocking organic spiral ribbons of wind-whipped desert sand
    for (let s = 0; s < 3; s++) {
      ctx.save();
      ctx.rotate((s * TAU) / 3);
      ctx.beginPath();
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const a = t * 2.4;
        const r = 16 + t * (62 + p * 18);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14 * (1 - p * 0.4);
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = s % 2 ? '#c9934c' : '#ecc178';
      ctx.lineWidth = 9 * (1 - p * 0.4);
      ctx.stroke();

      ctx.strokeStyle = '#ffebb8';
      ctx.lineWidth = 2.6 * (1 - p * 0.5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeGaaraCoffinSheet() {
  const fw = 220, fh = 220, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = p < 0.8 ? 0.94 : (1 - p) / 0.2;

    // Clamping twin sandstone sarcophagus jaws that seal inward -> implosion cracks at frames 4-5
    const clampGap = p < 0.65 ? (1 - p / 0.65) * 26 : 0;
    const drawHalf = dir => {
      ctx.save();
      ctx.translate(dir * clampGap, 0);
      const grad = ctx.createLinearGradient(-dir * 52, -70, dir * 10, 70);
      grad.addColorStop(0, '#a67638');
      grad.addColorStop(0.55, '#dfb267');
      grad.addColorStop(1, '#7a5224');
      ctx.fillStyle = grad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.lineTo(dir * 42, -52);
      ctx.lineTo(dir * 54, 0);
      ctx.lineTo(dir * 40, 56);
      ctx.lineTo(0, 68);
      ctx.lineTo(dir * 6, 18);
      ctx.lineTo(-dir * 5, 0);
      ctx.lineTo(dir * 6, -18);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Crushed sandstone surface striations
      ctx.strokeStyle = '#63411a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dir * 10, -34); ctx.lineTo(dir * 34, -22);
      ctx.moveTo(dir * 12, 16); ctx.lineTo(dir * 36, 28);
      ctx.stroke();
      ctx.restore();
    };
    drawHalf(-1);
    drawHalf(1);

    // Implosion fracture rays once jaws lock shut
    if (p >= 0.6) {
      const sp = (p - 0.6) / 0.4;
      ctx.strokeStyle = '#fff0c2';
      ctx.lineWidth = 2.8 * (1 - sp * 0.5);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (24 + sp * 46), Math.sin(a) * (24 + sp * 46)); ctx.stroke();
      }
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeGaaraSandWallSheet() {
  const fw = 210, fh = 200, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh - 26);
    const surge = Math.min(1, 0.35 + p * 0.85);
    ctx.globalAlpha = p < 0.78 ? 0.94 : (1 - p) / 0.22;
    ctx.scale(1, surge);

    // Sweeping sculpted crest of autonomous desert sand (like a rising tsunami of golden earth)
    const grad = ctx.createLinearGradient(0, 0, 0, -135);
    grad.addColorStop(0, '#784e1f');
    grad.addColorStop(0.55, '#d6a456');
    grad.addColorStop(1, '#ffe9b0');
    ctx.fillStyle = grad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;

    ctx.beginPath();
    ctx.moveTo(-66, 0);
    ctx.quadraticCurveTo(-56, -78, -28, -118);
    ctx.quadraticCurveTo(-4, -142, 26, -124);
    ctx.quadraticCurveTo(56, -104, 48, -74);
    ctx.quadraticCurveTo(32, -88, 12, -78);
    ctx.quadraticCurveTo(44, -44, 62, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Inner wind-carved sand striations
    ctx.strokeStyle = '#ffefbe';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-38, -26); ctx.quadraticCurveTo(-18, -88, 20, -108);
    ctx.moveTo(-16, -18); ctx.quadraticCurveTo(8, -56, 36, -68);
    ctx.stroke();

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// ---------- 5) ANNIE LEONHART: Hardened Crystal & Roundhouse Kick Cel Sheets ----------
function bakeAnnieKickSheet() {
  const fw = 230, fh = 230, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = 1 - p * 0.72;
    ctx.rotate(-0.45 + p * 0.85);

    const r = 68 + p * 26;
    const thick = Math.max(6, 30 * (1 - p * 0.65));
    ctx.beginPath();
    ctx.arc(0, 0, r, -1.55, 1.35);
    ctx.arc(0, 0, Math.max(8, r - thick), 1.35, -1.55, true);
    ctx.closePath();
    ctx.fillStyle = '#3bd6ff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Glowing hardened edge streak + electric gold accent
    ctx.beginPath();
    ctx.arc(0, 0, r - thick * 0.2, -1.35, 1.1);
    ctx.strokeStyle = '#fff9d6';
    ctx.lineWidth = Math.max(1.8, thick * 0.34);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Flying diamond hardening shards along crescent perimeter
    for (let s = 0; s < 3; s++) {
      const a = -0.9 + s * 0.9 + p * 0.4;
      const sx = Math.cos(a) * (r + 10 + p * 12), sy = Math.sin(a) * (r + 10 + p * 12);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a);
      ctx.fillStyle = '#99f0ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(0, -4); ctx.lineTo(-6, 0); ctx.lineTo(0, 4); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeAnnieCrystalSheet() {
  const fw = 220, fh = 220, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    const grow = Math.min(1, 0.3 + p * 0.95);
    ctx.globalAlpha = p < 0.78 ? 0.92 : (1 - p) / 0.22;
    ctx.scale(grow, grow);

    // Interlocking diamond prism spires around perimeter
    const prisms = 6;
    for (let i = 0; i < prisms; i++) {
      const a = (i / prisms) * TAU - Math.PI / 2;
      ctx.save();
      ctx.rotate(a);
      const grad = ctx.createLinearGradient(0, -24, 0, -92);
      grad.addColorStop(0, '#1f649e');
      grad.addColorStop(0.5, '#59d2ff');
      grad.addColorStop(1, '#eafaff');
      ctx.fillStyle = grad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-16, -24); ctx.lineTo(0, -92); ctx.lineTo(16, -24); ctx.lineTo(0, -10);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// ---------- 6) SHINOBU KOCHO: Insect Stinger Rapier & Morpho Butterfly Wing Cel Sheets ----------
function bakeShinobuStingerSheet() {
  const fw = 210, fh = 84, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + 28, fh / 2);

    // Ornate four-petal butterfly tsuba + ultra-slender silver rapier shaft flaring into venomous stinger tip
    ctx.fillStyle = '#4de8c4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(-20, -3.5, 20, 7); ctx.fill(); ctx.stroke();

    // Butterfly-wing tsuba handguard
    ctx.fillStyle = '#b97aff';
    ctx.beginPath();
    ctx.ellipse(2, -9, 4, 8, 0.35, 0, TAU);
    ctx.ellipse(2, 9, 4, 8, -0.35, 0, TAU);
    ctx.fill(); ctx.stroke();

    // Narrow rapier shaft & needle-like poisoned tip
    const len = 148 * Math.min(1, 0.45 + p * 0.85);
    ctx.strokeStyle = '#d8f6ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(len - 24, 0); ctx.stroke();

    const grad = ctx.createLinearGradient(len - 28, 0, len + 12, 0);
    grad.addColorStop(0, '#995cff');
    grad.addColorStop(0.6, '#5cf2d6');
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(len - 28, -5);
    ctx.lineTo(len + 12, 0);
    ctx.lineTo(len - 28, 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Pinpoint thrust shock-conic ripples along tip
    if (f >= 2) {
      ctx.strokeStyle = 'rgba(195, 130, 255, 0.88)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(len - 18, -16 * (1 - p * 0.4));
      ctx.lineTo(len + 14, 0);
      ctx.lineTo(len - 18, 16 * (1 - p * 0.4));
      ctx.stroke();
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeShinobuButterflySheet() {
  const fw = 120, fh = 110, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const flap = Math.cos((f / frames) * TAU);
    const wingScale = 0.25 + 0.75 * Math.abs(flap);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);

    // Symmetrical flapping morpho butterfly in violet -> mint-teal haori palette
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.scale(dir * wingScale, 1);
      const grad = ctx.createLinearGradient(0, -34, 44, 28);
      grad.addColorStop(0, '#f5f0ff');
      grad.addColorStop(0.55, '#9d6dff');
      grad.addColorStop(1, '#4be8c8');
      ctx.fillStyle = grad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;

      // Upper forewing + lower hindwing
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.quadraticCurveTo(22, -42, 46, -24);
      ctx.quadraticCurveTo(42, 0, 12, 4);
      ctx.quadraticCurveTo(36, 16, 26, 36);
      ctx.quadraticCurveTo(6, 30, 2, 8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Delicate haori vein accents
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(34, -18); ctx.moveTo(4, 4); ctx.lineTo(22, 22); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(0, 2, 2.5, 13, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// ---------- 7) RUDO SUREBREC: 3R Scrap Smash & Watchman Emblem Cel Sheets ----------
function bakeRudoScrapSheet() {
  const fw = 220, fh = 220, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = 1 - p * 0.72;
    ctx.rotate(p * 0.7);

    // Flying jagged Watchman scrap gear, rebar spike, and fiery orange chain links spiraling outward
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + p * 0.9;
      const dist = 26 + p * 56;
      const sx = Math.cos(a) * dist, sy = Math.sin(a) * dist;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + p * 3);
      ctx.fillStyle = i % 2 ? '#e65a28' : '#736a65';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      if (i % 2 === 0) {
        // Notched scrap cog / bolt
        ctx.beginPath();
        for (let t = 0; t < 8; t++) {
          const r = t % 2 ? 15 : 9;
          const ta = (t / 8) * TAU;
          t ? ctx.lineTo(Math.cos(ta) * r, Math.sin(ta) * r) : ctx.moveTo(Math.cos(ta) * r, Math.sin(ta) * r);
        }
        ctx.closePath();
      } else {
        // Jagged rebar spike
        ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(14, 0); ctx.lineTo(-10, 6); ctx.closePath();
      }
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeRudoWatchmanSheet() {
  const fw = 210, fh = 210, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = p < 0.78 ? 0.92 : (1 - p) / 0.22;
    const sc = 0.78 + p * 0.28;
    ctx.scale(sc, sc);

    // Watchman cross-stitch glove sigil + chaotic glowing chain ring
    ctx.strokeStyle = '#ff6d2e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-58, -58); ctx.lineTo(58, 58);
    ctx.moveTo(58, -58); ctx.lineTo(-58, 58);
    ctx.stroke();

    // Sewn cross-stitches over the X
    ctx.strokeStyle = '#ffe5b8';
    ctx.lineWidth = 2.2;
    for (const d of [-34, -18, 18, 34]) {
      ctx.beginPath();
      ctx.moveTo(d - 6, d + 6); ctx.lineTo(d + 6, d - 6);
      ctx.moveTo(d - 6, -d - 6); ctx.lineTo(d + 6, -d + 6);
      ctx.stroke();
    }
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// ---------- 8) YOO JINHO: Knight's Heater Shield & Steel Sword Slash Cel Sheets ----------
function bakeYooShieldSheet() {
  const fw = 200, fh = 210, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    const bump = p < 0.4 ? 0.8 + (p / 0.4) * 0.26 : 1.06 - ((p - 0.4) / 0.6) * 0.06;
    ctx.globalAlpha = p < 0.8 ? 0.94 : (1 - p) / 0.2;
    ctx.scale(bump, bump);

    // Classic dungeon raid steel + gold-rimmed heater shield crest
    const grad = ctx.createLinearGradient(-44, -62, 44, 62);
    grad.addColorStop(0, '#c2ccd6');
    grad.addColorStop(0.5, '#596775');
    grad.addColorStop(1, '#2f3842');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#e5b85c';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(48, -48);
    ctx.lineTo(44, 14);
    ctx.quadraticCurveTo(28, 52, 0, 70);
    ctx.quadraticCurveTo(-28, 52, -44, 14);
    ctx.lineTo(-48, -48);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Inner cross brace & rivet highlights
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -48); ctx.lineTo(0, 52);
    ctx.moveTo(-30, -10); ctx.lineTo(30, -10);
    ctx.stroke();
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

function bakeYooSwordSheet() {
  const fw = 210, fh = 210, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  const ctx = get2d(sheet);
  if (!ctx) return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    ctx.save();
    ctx.translate(f * fw + fw / 2, fh / 2);
    ctx.globalAlpha = 1 - p * 0.72;
    ctx.rotate(-0.35 + p * 0.55);

    const r = 64 + p * 22;
    const thick = Math.max(5, 22 * (1 - p * 0.65));
    ctx.beginPath();
    ctx.arc(0, 0, r, -1.45, 1.35);
    ctx.arc(0, 0, Math.max(8, r - thick), 1.35, -1.45, true);
    ctx.closePath();
    ctx.fillStyle = '#e5b85c';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r - thick * 0.25, -1.25, 1.15);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, thick * 0.35);
    ctx.stroke();
    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

export function getPhase4Sprites(charId) {
  if (cache[charId]) return cache[charId];
  if (charId === 'zenitsu') {
    const boltSmear = bakeZenitsuBoltSheet();
    if (!boltSmear) return null;
    cache.zenitsu = {
      boltSmear,
      katana: bakeZenitsuKatanaSheet(),
      impact: bakeZenitsuImpactSheet(),
    };
    return cache.zenitsu;
  }
  if (charId === 'sukuna') {
    const cleave = bakeSukunaCleaveSheet();
    if (!cleave) return null;
    cache.sukuna = {
      cleave,
      shrine: bakeSukunaShrineSheet(),
      spiderweb: bakeSukunaSpiderwebSheet(),
    };
    return cache.sukuna;
  }
  if (charId === 'kenpachi') {
    const nozarashi = bakeKenpachiSwordSheet();
    if (!nozarashi) return null;
    cache.kenpachi = {
      nozarashi,
      smear: bakeKenpachiSmearSheet(),
      reiatsu: bakeKenpachiReiatsuSheet(),
    };
    return cache.kenpachi;
  }
  if (charId === 'gaara') {
    const swirl = bakeGaaraSwirlSheet();
    if (!swirl) return null;
    cache.gaara = {
      swirl,
      coffin: bakeGaaraCoffinSheet(),
      wall: bakeGaaraSandWallSheet(),
    };
    return cache.gaara;
  }
  if (charId === 'annie') {
    const kick = bakeAnnieKickSheet();
    if (!kick) return null;
    cache.annie = {
      kick,
      crystal: bakeAnnieCrystalSheet(),
    };
    return cache.annie;
  }
  if (charId === 'shinobu') {
    const stinger = bakeShinobuStingerSheet();
    if (!stinger) return null;
    cache.shinobu = {
      stinger,
      butterfly: bakeShinobuButterflySheet(),
    };
    return cache.shinobu;
  }
  if (charId === 'rudo') {
    const scrap = bakeRudoScrapSheet();
    if (!scrap) return null;
    cache.rudo = {
      scrap,
      watchman: bakeRudoWatchmanSheet(),
    };
    return cache.rudo;
  }
  if (charId === 'yoo') {
    const shield = bakeYooShieldSheet();
    if (!shield) return null;
    cache.yoo = {
      shield,
      sword: bakeYooSwordSheet(),
    };
    return cache.yoo;
  }
  return null;
}

export function drawSpriteFrame(ctx, sheet, frameIdx, x, y, { scale = 1, angle = 0, flipX = false, alpha = 1 } = {}) {
  if (!sheet || !ctx || !ctx.drawImage) return;
  const idx = ((Math.floor(frameIdx) % sheet.frames) + sheet.frames) % sheet.frames;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  if (flipX) ctx.scale(-1, 1);
  const w = sheet.fw * scale, h = sheet.fh * scale;
  ctx.drawImage(sheet.canvas, idx * sheet.fw, 0, sheet.fw, sheet.fh, -w / 2, -h / 2, w, h);
  ctx.restore();
}
