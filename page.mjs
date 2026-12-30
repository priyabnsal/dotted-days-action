import { readFileSync } from 'node:fs';
import { daysIn } from './contributions.mjs';

const font = readFileSync(new URL('./patrick-hand.woff2', import.meta.url)).toString('base64');
const ink = '#1c2541';
const muted = '#566079';
const pens = [
  { kind: 'commits', label: 'Commits', color: '#2b59c3' },
  { kind: 'prs', label: 'PRs', color: '#1f7a4d' },
  { kind: 'reviews', label: 'Reviews', color: '#7442b8' },
  { kind: 'issues', label: 'Issues', color: '#c9342a' },
];
const crosses = [
  'M5.2 4.6C9 8.6 13.8 14 18.9 19.6M18.4 4.9C14.6 9.2 9.8 14.2 5 19.1',
  'M4.6 5.6C9.4 9.6 14.2 14.6 19.2 18.6M19.3 5C14.4 9 9.4 14.6 5.6 19.4',
  'M5.8 4.4C9.2 9.4 14.4 14.8 18.4 19.2M19 5.8C13.8 9.8 9.6 13.8 4.8 18.6',
];
const width = 480;
const top = 112;
const row = 22;
const column = (index) => 118 + index * 58;
const chart = { left: 340, right: 446 };
const escape = (text) => text.replace(/[&<>"]/g, (letter) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[letter]);
const text = (x, y, value, { size = 17, color = ink, anchor = 'start' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}">${escape(String(value))}</text>`;

/** Draws one month as an SVG. Days after `today` are left faint and empty. */
export function draw({ username, month, today, days, totals }) {
  const count = daysIn(month);
  const first = new Date(`${month}-01T00:00:00Z`);
  const title = first.toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const height = top + count * row + 58;
  const most = Math.max(1, ...Object.values(totals));
  const out = [];
  const dots = [];
  for (let day = 1; day <= count; day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    const y = top + (day - 1) * row;
    const future = date > today;
    const weekday = 'SMTWTFS'[(first.getUTCDay() + day - 1) % 7];
    out.push(`<g${future ? ' opacity=".4"' : ''}>${text(46, y + 6, day, { anchor: 'end' })}${text(64, y + 6, weekday, { color: muted, anchor: 'middle' })}</g>`);
    if (future) continue;
    pens.forEach(({ kind, color }, index) => {
      if (days[kind].has(date)) out.push(`<path d="${crosses[(day + index) % crosses.length]}" transform="translate(${column(index) - 9} ${y - 9}) scale(.75)" stroke="${color}"/>`);
    });
    // Square root keeps one very busy day from flattening the rest.
    dots.push([Number((chart.left + Math.sqrt((totals[date] ?? 0) / most) * (chart.right - chart.left)).toFixed(1)), y]);
  }
  const active = Object.values(totals).filter(Boolean).length;
  const bottom = top + count * row + 14;
  const summary = pens.map(({ kind, label }) => `${label} on ${days[kind].size}`).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d">
<title id="t">${escape(`${username}'s ${title} on GitHub`)}</title>
<desc id="d">${escape(`Active on ${active} ${active === 1 ? 'day' : 'days'}. Days with each: ${summary}.`)}</desc>
<style>@font-face{font-family:"Patrick Hand";src:url(data:font/woff2;base64,${font}) format("woff2")}text{font-family:"Patrick Hand","Comic Sans MS",cursive}</style>
<defs><pattern id="g" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="#e3ebf3"/></pattern></defs>
<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="10" fill="#fcfdfe"/>
<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="10" fill="url(#g)" stroke="#c9d4e0"/>
${text(28, 48, title.toUpperCase(), { size: 32 })}
${text(width - 28, 46, username, { size: username.length > 20 ? 12 : 17, color: muted, anchor: 'end' })}
${pens.map(({ label, color }, index) => text(column(index), 86, label, { size: 16, color, anchor: 'middle' })).join('')}
${text((chart.left + chart.right) / 2, 86, 'How much', { size: 16, anchor: 'middle' })}
<g fill="none" stroke-width="2.6" stroke-linecap="round">
${out.join('\n')}
<polyline points="${dots.map((dot) => dot.join(',')).join(' ')}" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>
</g>
${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${ink}"/>`).join('')}
<path d="M28 ${bottom - 8}H${width - 28}" stroke="#c9d4e0"/>
${text(64, bottom + 16, 'Days', { size: 16, color: muted, anchor: 'end' })}
${pens.map(({ kind, color }, index) => text(column(index), bottom + 16, days[kind].size, { color, anchor: 'middle' })).join('')}
${text((chart.left + chart.right) / 2, bottom + 16, `${active} active`, { anchor: 'middle' })}
</svg>
`;
}
