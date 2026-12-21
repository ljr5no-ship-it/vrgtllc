/* vx-art.js - the sticker sheet: every printed graphic on the bikes, cars and riders, drawn once at start-up.
   The sheet holds no real colours. Red means "the ride's paint", green "its accent", blue "white" and black
   "near-black", so one sheet recolours itself for every paint job in the garage. Material M_DECAL reads it:
   a vertex colour's red and green are its place on the sheet, blue is 1 for lacquer and 0 for cloth. */
(() => {
'use strict';
const S = 1024, P = '#f00', A = '#0f0', W = '#00f', K = '#000';
const R = { factory: [0, 0, 512, 256], stripe: [512, 0, 512, 256], tail: [0, 256, 512, 192], back: [512, 256, 256, 256], front: [768, 256, 256, 256], digits: [0, 512, 1024, 128], tyre: [0, 640, 1024, 56],
  word: [0, 700, 512, 86], riot: [512, 700, 512, 86], racing: [0, 790, 512, 62], parts: [512, 790, 512, 62], helmet: [0, 920, 512, 104], leg: [512, 920, 512, 104] };
['VIPER 250F', 'RIDGE 450', 'VOLT E-MX', 'NOMAD 500', 'STROKER', 'HORNET'].forEach((w, i) => { R['m' + i] = [i * 170, 856, 168, 60]; });
VX.Art = {
  R,
  /** Vertex colour for a point (u right, v down, both 0..1) inside a named graphic. */
  uv(name, u, v, gloss = 1) { const r = R[name], e = 2.5; return [(r[0] + e + clamp(u, 0, 1) * (r[2] - 2 * e)) / S, (r[1] + e + clamp(v, 0, 1) * (r[3] - 2 * e)) / S, gloss]; },
  digit(d, u, v, gloss = 1) { return [(d * 102.4 + 6 + clamp(u, 0, 1) * 90) / S, (514 + clamp(v, 0, 1) * 124) / S, gloss]; },
  draw() {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = K; g.fillRect(0, 0, S, S);
    const HEAVY = 'italic 900 ', FACE = 'px "Segoe UI Black","Arial Black",Impact,sans-serif';
    const box = (n, bg, f) => { const [x, y, w, h] = R[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); g.translate(x, y); f(w, h); g.restore(); };
    const poly = (col, ...p) => { g.fillStyle = col; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
    const text = (t, x, y, size, max, col, line, lw = 8) => { g.font = HEAVY + size + FACE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const m = g.measureText(t).width, k = Math.min(1, max / m); g.save(); g.translate(x, y); g.scale(k, 1); if (line) { g.strokeStyle = line; g.lineWidth = lw; g.strokeText(t, 0, 0); } g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
    // side panels: u 0 is the front of the bike
    box('factory', P, (w, h) => { poly(K, [0, h], [0, h * .62], [w * .34, h * .30], [w * .62, h * .34], [w, h * .02], [w, h * .30], [w * .60, h * .64], [w * .30, h]); poly(W, [0, h * .60], [w * .33, h * .27], [w * .62, h * .31], [w, 0], [w, h * .05], [w * .62, h * .37], [w * .34, h * .33], [0, h * .68]);
      poly(A, [w * .06, h], [w * .32, h * .62], [w * .60, h * .64], [w, h * .34], [w, h * .44], [w * .62, h * .73], [w * .36, h * .72], [w * .18, h]); for (let i = 0; i < 6; i++) poly(W, [w * (.66 + i * .05), h * .92], [w * (.685 + i * .05), h * .92], [w * (.73 + i * .05), h * .70], [w * (.705 + i * .05), h * .70]);
      g.globalAlpha = .28; for (let i = 0; i < 5; i++) poly(K, [w * (.05 + i * .06), 0], [w * (.08 + i * .06), 0], [w * (.02 + i * .06), h * .3], [w * (-.01 + i * .06), h * .3]); g.globalAlpha = 1; });
    box('stripe', P, (w, h) => { poly(W, [0, h * .74], [w * .4, h * .46], [w, h * .30], [w, h * .50], [w * .42, h * .64], [0, h * .94]); poly(A, [0, h * .98], [w * .42, h * .69], [w, h * .55], [w, h * .62], [w * .44, h * .76], [w * .1, h]); });
    box('tail', P, (w, h) => { poly(K, [0, h], [0, h * .7], [w * .5, h * .5], [w, h * .55], [w, h]); poly(W, [0, h * .66], [w * .5, h * .45], [w, h * .49], [w, h * .57], [w * .5, h * .53], [0, h * .76]); poly(A, [w * .2, h], [w * .55, h * .66], [w, h * .72], [w, h * .82], [w * .6, h * .78], [w * .36, h]); });
    // tyre walls: lettering moulded in the rubber
    { const [x, y, w, h] = R.tyre; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalAlpha = .42; text('VERGENT', x + 190, y + h / 2, 44, 330, W); text('TERRAIN MX', x + 560, y + h / 2, 30, 240, W); text('VX', x + 850, y + h / 2, 44, 120, W); g.fillStyle = W; g.globalAlpha = .16; for (let i = 0; i < 128; i++) g.fillRect(x + i * 8, y, 3, 7); g.restore(); }
    for (let d = 0; d < 10; d++) text(String(d), d * 102.4 + 49, 580, 122, 80, W);
    const label = (n, t, bg, col, line) => box(n, bg, (w, h) => text(t, w / 2, h * .54, h * .86, w * .93, col, line, 7));
    label('word', 'VERGENT', P, W, K); label('riot', 'APEX RIOT', K, W); label('racing', 'VX RACING', K, A); label('parts', 'FORGED BY VERGENT', W, K);
    ['VIPER 250F', 'RIDGE 450', 'VOLT E-MX', 'NOMAD 500', 'STROKER', 'HORNET'].forEach((w, i) => label('m' + i, w, K, W));
    // the rider's kit
    box('front', P, (w, h) => { poly(K, [0, 0], [w * .22, 0], [w * .42, h * .5], [w * .3, h], [0, h]); poly(K, [w, 0], [w * .78, 0], [w * .58, h * .5], [w * .7, h], [w, h]); poly(W, [w * .22, 0], [w * .27, 0], [w * .47, h * .5], [w * .35, h], [w * .3, h], [w * .42, h * .5]); poly(W, [w * .78, 0], [w * .73, 0], [w * .53, h * .5], [w * .65, h], [w * .7, h], [w * .58, h * .5]); g.fillStyle = K; g.fillRect(0, h * .27, w, h * .2); text('VERGENT', w / 2, h * .375, 46, w * .74, W); });
    box('back', P, (w, h) => { poly(K, [0, 0], [w, 0], [w, h * .16], [w * .5, h * .3], [0, h * .16]); poly(W, [0, h * .16], [w * .5, h * .3], [w, h * .16], [w, h * .2], [w * .5, h * .35], [0, h * .2]); poly(K, [0, h], [0, h * .55], [w * .16, h], [w, h], [w, h * .55], [w * .84, h]); poly(A, [0, h * .5], [0, h * .58], [w * .15, h], [w * .2, h]); poly(A, [w, h * .5], [w, h * .58], [w * .85, h], [w * .8, h]); });
    box('leg', K, (w, h) => { poly(P, [0, h * .1], [w * .5, h * .28], [w, h * .12], [w, h * .55], [w * .55, h * .72], [0, h * .6]); poly(W, [0, h * .64], [w * .55, h * .77], [w, h * .6], [w, h * .68], [w * .55, h * .86], [0, h * .72]); text('VX', w * .28, h * .4, 52, 90, W); text('RIOT', w * .76, h * .42, 40, 150, W); });
    box('helmet', P, (w, h) => { poly(K, [0, h], [w * .1, h * .55], [w * .45, h * .42], [w, h * .7], [w, h]); poly(W, [w * .08, h * .54], [w * .45, h * .34], [w, h * .60], [w, h * .72], [w * .45, h * .45]); poly(A, [w * .3, 0], [w * .42, 0], [w * .62, h * .36], [w * .5, h * .32]); poly(K, [w * .5, 0], [w * .56, 0], [w * .76, h * .42], [w * .7, h * .39]); text('VERGENT', w * .55, h * .84, 28, 190, W); });
    return c;
  },
  /** Upload the sheet; the renderer calls this whenever it builds its context. */
  texture(gl) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.cv || (this.cv = this.draw())); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.activeTexture(gl.TEXTURE0); return t; }
};
})();