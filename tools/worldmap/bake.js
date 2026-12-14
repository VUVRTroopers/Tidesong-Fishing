/* Bakes the waters map (see paint.js) into img/map/: run it after changing the painter, from the
   repository's root:  node tools/worldmap/bake.js [pixels-per-unit] [webp-quality]
   It needs Playwright's Chromium (any recent one). It prints the layout the game needs (meta); the
   same numbers live at the top of js/worldmap.js, so copy them there if the boxes have changed. */
'use strict';
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');

(async () => {
  const K = +(process.argv[2] || 1.2), Q = +(process.argv[3] || 0.86);
  const root = path.resolve(__dirname, '..', '..'), out = path.join(root, 'img', 'map');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.join(__dirname, 'bake.html'));
  await page.waitForFunction(() => document.title === 'ready');
  const res = await page.evaluate(([k, q]) => window.bake(k, q), [K, Q]);
  for (const [name, b64] of Object.entries(res.out)) {
    const buf = Buffer.from(b64, 'base64');
    fs.writeFileSync(path.join(out, name), buf);
    console.log(name.padEnd(22), (buf.length / 1024).toFixed(0).padStart(5), 'KB');
  }
  console.log(JSON.stringify(res.meta));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
