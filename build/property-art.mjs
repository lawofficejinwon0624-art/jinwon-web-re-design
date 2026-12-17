// One blueprint per field, reused by the deck, page header and share card.
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { ROOT, esc } from './lib.mjs';
import { propertyPages } from './data/property.mjs';

const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const svg = (width, height, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;

function scene(id) {
  const line = '#accdf6', accent = '#f6cc84';
  const face = '#223e61', side = '#152e4b', roof = '#355477';
  const building = (x, y, w, d, h, marked = false) => {
    const wall = (width, direction) => `<g transform="matrix(1 ${direction * 0.48} 0 1 ${direction > 0 ? -width : 0} ${direction > 0 ? -width * 0.48 : 0})">
      <rect width="${width}" height="${h}" fill="${direction > 0 ? face : side}"/>
      <rect width="${width}" height="${h - 14}" fill="url(#windows)"/>
      ${repeat(width / 32, i => `<path d="M${i*32+1} 0v${h-14}m2 0v-${h-14}" opacity=".7"/>`)}
      <path d="M0 ${h-14}h${width}M0 2h${width}M6 ${h}v-10h14v10M10 ${h-10}v10"/>
      ${marked && direction > 0 ? `<path d="M67 61h29v23H67z" fill="${accent}" stroke="${accent}"/><path d="M81 62v21M68 72h28" stroke="${face}"/>` : ''}
    </g>`;
    return `<g transform="translate(${x} ${y-h})">
      ${wall(w, 1)}${wall(d, -1)}
      <g transform="matrix(1 .48 -1 .48 ${d-w} ${-(w+d)*.48})">
        <rect width="${w}" height="${d}" fill="${roof}"/>
        <rect x="4" y="4" width="${w-8}" height="${d-8}"/>
        <path d="M8 10h${w-16}m-${w-16} 4h${w-16}" opacity=".65"/>
      </g>
      <path d="M-18 -27v-9l20-10 30 14v10L12-12z" fill="${face}"/>
      <path d="M-18 -36l30 14 20-10M12-22v10m-25-16 20 10"/>
    </g>`;
  };
  const district = id !== 'eviction';
  const blocks = id === 'real-estate'
    ? building(365,252,96,64,166) + building(178,260,96,64,94) + building(282,327,96,64,142)
    : district ? building(240,222,96,64,94) + building(382,279,96,64,178) + building(206,326,128,64,130)
      : building(275,327,160,96,202,true);
  const detail = district ? `<path d="M41 229 265 337 485 230" stroke-width="2"/>
    <circle cx="41" cy="229" r="3"/><circle cx="265" cy="337" r="3"/><circle cx="485" cy="230" r="3"/>`
    : `<path d="M196 160v-40l103-51h139" stroke-width="1.7"/><circle cx="196" cy="160" r="3"/><circle cx="438" cy="69" r="3"/>
      <path d="M427 63v-12h13m-13 26v12h13M500 63v-12h-13m13 26v12h-13" opacity=".7"/>
      <path d="M447 58h45v23h-45zM464 59v14m0 8v-4m0-7h17v11"/>`;
  return `<defs>
    <pattern id="windows" width="16" height="12" patternUnits="userSpaceOnUse">
      <path d="M0 0h16M4 3h10v7H4zM10 3v7" fill="${line}" fill-opacity=".07" stroke="${line}" stroke-width=".7"/>
    </pattern>
    <pattern id="plots" width="172" height="108" patternUnits="userSpaceOnUse">
      <path d="M0 0h158v94H0zM5 5h148v84H5zM32 5v84M55 5v84M88 5v84M110 5v84M5 42h148" fill="none" stroke="${line}" stroke-width=".9"/>
    </pattern>
  </defs>
  <g fill="none" stroke="${line}" stroke-width="1" stroke-linejoin="round">
    <g transform="matrix(1 .48 -1 .48 261 103)">
      <rect x="-210" y="-198" width="720" height="690" fill="url(#plots)" stroke="none" opacity=".24"/>
      <path d="M0 0h222v217H0z" fill="${side}" stroke-width="1.4"/>
      <path d="M6 6h210v205H6zM17 17h188v183H17z" stroke-dasharray="3 4"/>
      <path d="M-160 -10h660M-160 227h660M-10 -150v640M232 -150v640" opacity=".55"/>
    </g>
    <path d="M40 38v240M64 78h412M480 57v210M265 10v340M58 155h414M89 32v167" stroke-dasharray="4 6" opacity=".37"/>
    <path d="M33 78h14m-7-7v14m432 70h16m-8-8v16M83 155h12m-6-6v12" />
    ${blocks}<g stroke="${accent}">${detail.replaceAll('<circle ', `<circle fill="${accent}" `)}</g>
  </g>`;
}

export function buildPropertyArt() {
  const folder = path.join(ROOT, 'images/property');
  fs.mkdirSync(folder, { recursive: true });
  const logo = fs.readFileSync(path.join(ROOT, 'assets/logo-emblem.png')).toString('base64');
  const font = { fontFiles: [path.join(ROOT, 'assets/NanumGothic-Bold.ttf')], loadSystemFonts: false, defaultFontFamily: 'NanumGothic' };
  for (const item of propertyPages) {
    const dark = scene(item.id);
    const write = (suffix, data) => fs.writeFileSync(path.join(folder, item.id + suffix), data);
    write('.svg', svg(520,360,dark));
    const card = svg(1200,630,`<rect width="1200" height="630" fill="#102039"/>
      <g transform="translate(613 116) scale(1.13)">${dark}</g>
      <image href="data:image/png;base64,${logo}" x="64" y="59" width="48" height="48"/>
      <g font-family="NanumGothic" font-weight="700" fill="#fff">
        <text x="128" y="94" font-size="28">법률사무소 진원</text>
        <text x="64" y="253" fill="#f6cc84" font-size="27">${item.name}</text>
        ${item.headline.map((line,i) => `<text x="60" y="${337+74*i}" font-size="51">${esc(line)}</text>`).join('')}
      </g>`);
    write('.png', new Resvg(card, { font }).render().asPng());
  }
}
