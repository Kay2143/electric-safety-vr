// index.html(전기+소방 모두)에서 한 가지 체험만 하는 파일을 만든다.
//   node build.mjs  →  elec.html(체험 고르기: A 전기·B 소방), fire.html(소방안전만)
// 게임을 고칠 때는 index.html만 고치고 이 스크립트를 다시 돌린다.
import fs from 'fs';
const src = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const OUT = {
  pick: { file: 'elec.html', title: '안전 체험 VR (A 전기 · B 소방 · C 비상가방)' },   // 전기안전 주소: 처음에 A 전기 / B 소방 / C 비상가방을 고른다
  fire: { file: 'fire.html', title: '소방안전 체험 VR' },
  bag:  { file: 'bag.html',  title: '비상가방 체험 VR' },
};
for (const [mode, o] of Object.entries(OUT)) {
  if (!src.includes('<title>라온이네 집 전기안전 VR</title>') || !src.includes('<script type="module">')) throw new Error('index.html 형식이 바뀌었어요');
  const html = src
    .replace('<title>라온이네 집 전기안전 VR</title>', `<title>${o.title}</title>`)
    .replace('<script type="module">', `<script>window.VR_MODE='${mode}';</script>\n<script type="module">`);
  fs.writeFileSync(new URL('./' + o.file, import.meta.url), html);
  console.log('만듦:', o.file);
}
