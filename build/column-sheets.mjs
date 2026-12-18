// Original, printable A4 sheets. All copy comes from versioned source,
// never from user input or a private document.
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { ROOT } from './lib.mjs';
import tools from '../server/column-tools.cjs';
import seo from '../server/seo.cjs';

const assets = path.join(ROOT, 'assets');
const logo = fs.readFileSync(path.join(assets,'logo-emblem.png')).toString('base64');
const navy = '#16283E', grey = '#45596D';
function text(x, y, size, content, color = navy, extra = '') {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${extra}>${seo.esc(content)}</text>`;
}
const line = (y, x=62, end=732) => `<path d="M${x} ${y} H${end}" stroke="#C6D3E0"/>`;
function wrap(content, x, y, width, size) {
  const lines = []; let s = '';
  for (const word of content.split(' ')) {
    const candidate = [s, word].filter(Boolean).join(' ');
    if ([...candidate].reduce((w, c) => w + (/[ -~]/.test(c) ? 0.6 : 1), 0) * size > width) {
      lines.push(s); s = word;
    } else s = candidate;
  }
  lines.push(s);
  if (lines.length>3) throw Error('Worksheet example does not fit');
  return lines.map((s,i)=>text(x,y+i*22,size,s)).join('');
}
function sheet(m) {
  const c = m.accent;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1588" height="2246" viewBox="0 0 794 1123">
    <rect width="794" height="1123" fill="white"/>
    <g font-family="NanumGothic" font-weight="700">
    <rect width="794" height="10" fill="${c}"/>
    <rect x="62" y="42" width="36" height="36" rx="9" fill="${navy}"/>
    <image x="67" y="47" width="26" height="26" href="data:image/png;base64,${logo}"/>
    ${text(110,67,18,'법률사무소 진원')}${text(732,65,13,'상담 준비 자료  /  '+seo.CATEGORIES[m.category],c,'text-anchor="end"')}
    ${text(62,137,37,m.short)}${text(62,174,16,'자료를 보며 확인한 내용만 적고, 불분명한 부분은 마지막 칸에 질문으로 남기세요.',grey)}
    ${line(201)}
    ${text(62,237,16,'가상 예시',c)}${text(152,237,16,m.sample)}
    ${m.examples.map(([title,body],i)=>{
      const x=62+i*342;
      return `<rect x="${x}" y="254" width="328" height="128" rx="10" fill="#F2F6FA"/>
      ${text(x+16,283,14,title,c)}${wrap(body,x+16,310,292,14)}`;
    }).join('')}
    ${m.rows.map(([name,q,hint],i)=>{
      const y=432+i*148;
      return `<rect x="63" y="${y-16}" width="17" height="17" rx="3" stroke="${c}" stroke-width="1.7" fill="white"/>
        ${text(94,y,18,name,c)}${text(235,y,18,q)}
        ${text(94,y+30,14,hint,grey)}${line(y+72,94)}${line(y+110,94)}`;
    }).join('')}
    ${text(62,884,18,'아직 확인할 질문',c)}${line(929)}${line(971)}
    ${text(62,1010,13,'참고   '+m.law[0]+'   ·   '+m.judgment[0],grey)}
    ${text(62,1037,13,'개인 정리용 자료입니다. 공식 신청서나 합의서로 사용할 수 없습니다.',grey)}
    ${text(62,1082,15,'www.jinwonlaw.co.kr',navy)}${text(732,1082,15,'법률상담   1551-4308',navy,'text-anchor="end"')}
    </g></svg>`;
}
export function buildColumnSheets(output) {
  for (const m of Object.values(tools.materials)) {
    const target = path.join(output, tools.imagePath(m));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const image = new Resvg(sheet(m), { font: { fontFiles: [path.join(assets, 'NanumGothic-Bold.ttf')], loadSystemFonts: false, defaultFontFamily: 'NanumGothic' } }).render();
    fs.writeFileSync(target, image.asPng());
  }
}
