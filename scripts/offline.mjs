// Makes sharp-eyes-offline.html: the whole game in one file. Double-click it and it plays, with
// no internet and no server (conversations use the hand-written lines).
//
//   npm run offline
//
// Browsers do not load script files next to a page opened from disk, so everything goes inside.

import { readFileSync, writeFileSync } from 'node:fs';

const at = (path) => new URL(`../${path}`, import.meta.url);
const built = (path) => readFileSync(at(`dist/${path.replace(/^\.?\//, '')}`), 'utf8');

let page = built('index.html');
let parts = 0;
// Functions as replacements: the code itself may contain "$&" and the like.
page = page.replace(/<script type="module"[^>]*\ssrc="([^"]+)"[^>]*><\/script>/g, (_, src) => {
  parts += 1;
  // Nothing in the code may look like the end of the script, or the start of a comment, to the page.
  const code = built(src).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
  return `<script type="module">\n${code}\n</script>`;
});
page = page.replace(/<link rel="stylesheet"[^>]*\shref="([^"]+)"[^>]*>/g, (_, href) => {
  parts += 1;
  return `<style>\n${built(href)}\n</style>`;
});
if (parts < 2 || /(?:src|href)="\.?\/?assets\//.test(page)) {
  console.error('The built page does not look as expected, so no offline copy was made.');
  process.exit(1);
}
writeFileSync(at('sharp-eyes-offline.html'), page);
console.log(`sharp-eyes-offline.html: ${(page.length / 1e6).toFixed(1)} MB`);
