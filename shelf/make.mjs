/* Writes the pages from list.mjs. With --check it writes nothing and fails if anything is missing or out of date. */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GROUPS, BENCH } from './list.mjs';
const SITE = 'https://cmdrdan.github.io/Claude-fun/', root = fileURLToPath(new URL('..', import.meta.url)), check = process.argv.includes('--check'), all = GROUPS.flatMap(g => g.builds), wrong = [];
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'], n = WORDS[all.length] || String(all.length), Nth = n[0].toUpperCase() + n.slice(1);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
for (const b of all) { if (!existsSync(`${root}builds/${b.dir}/index.html`)) wrong.push(`${b.dir}: no page`); if (!existsSync(`${root}shelf/pics/${b.dir}.jpg`)) wrong.push(`${b.dir}: no picture`); if (!/^https:\/\/claude\.ai\/artifact\/\w+$/.test(b.open)) wrong.push(`${b.dir}: odd link`); }
if (new Set(all.map(b => b.dir)).size !== all.length || new Set(all.map(b => b.open)).size !== all.length) wrong.push('the same build or link twice');
const page = online => { const up = online ? '' : 'shelf/', item = b => `      <li><a href="${online ? b.open : `builds/${b.dir}/index.html`}"${online ? ' target="_blank" rel="noopener"' : ''}><img src="${up}pics/${b.dir}.jpg" width="800" height="533" alt="" loading="lazy"><strong>${esc(b.title)}</strong></a><p>${esc(b.text)}</p></li>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Holiday workshop</title>
<meta name="claude:search" content="The front page of a holiday workshop: ${n} games, puzzles and small machines that run in a web browser, each with a picture, a description and a link. ${esc(all.map(b => b.title).join(', '))}.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=BIZ+UDPGothic:wght@400;700&family=Yusei+Magic&display=swap">
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<header><h1>Holiday workshop</h1><p>${Nth} games, puzzles and small machines, built by Claude over the holidays of 2026. Each one runs in the browser, on a phone or a computer. There is nothing to install.</p></header>
<main>
${GROUPS.map(g => `  <section>
    <h2>${esc(g.name)}</h2><p class="about">${esc(g.about)}</p>
    <ul>
${g.builds.map(item).join('\n')}
    </ul>
  </section>`).join('\n')}
${BENCH.length ? `  <section class="bench">
    <h2>On the bench</h2><p class="about">Not finished yet. Each one gets its place above when it is.</p>
    <ul>${BENCH.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
  </section>\n` : ''}</main>
</body>
</html>
`; };
const old = readFileSync(root + 'README.md', 'utf8'), A = '<!-- builds: written by shelf/make.mjs -->', Z = '<!-- end of builds -->', from = old.indexOf(A), to = old.indexOf(Z); if (from < 0 || to < 0) { console.error('README.md has lost its marks'); process.exit(1); }
const table = GROUPS.map(g => `### ${g.name}\n\n| | |\n| --- | --- |\n${g.builds.map(b => `| [<img src="shelf/pics/${b.dir}.jpg" width="300" alt="${esc(b.title)}">](${SITE}builds/${b.dir}/) | **[${b.title}](${SITE}builds/${b.dir}/)**<br>${b.text}<br><br>[The code](builds/${b.dir}) |`).join('\n')}\n`).join('\n') + (BENCH.length ? `\n### On the bench\n\nNot finished yet. Each one gets its place above when it is.\n\n${BENCH.map(b => `- ${b}`).join('\n')}\n` : '');
const out = { 'index.html': page(false), 'shelf/artifact.html': page(true), 'README.md': old.slice(0, from + A.length) + '\n\n' + table + '\n' + old.slice(to) };
for (const [f, text] of Object.entries(out)) { if (!check) writeFileSync(root + f, text); else if (!existsSync(root + f) || readFileSync(root + f, 'utf8') !== text) wrong.push(`${f} is out of date: run node shelf/make.mjs`); }
if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); } console.log(`All good: ${all.length} builds, each with a page, a picture and a link.${check ? '' : ' Pages written.'}`); const loose = readdirSync(root + 'builds').filter(d => !all.some(b => b.dir === d)); if (loose.length) console.log('Not on the page yet: ' + loose.join(', '));
