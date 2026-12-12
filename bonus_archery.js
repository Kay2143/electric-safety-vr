// 보너스 체험: 양궁 (화살 10발 · 30초). 시작 전에 설명판을 보여 주고 검지 버튼(화면은 시작 단추)으로 시작. 10발을 다 쏘거나 30초가 지나면 끝
// VR: 한 손(처음엔 왼손)으로 활을 잡고, 다른 손을 시위 가까이 가져가 검지(또는 쥐기) 버튼을 누른 채 뒤로 당겼다가 놓으면 화살이 날아간다.
//     많이 당길수록 세고 멀리 날아가며, 화살은 중력 때문에 조금씩 떨어진다. A·X 버튼: 활 든 손 바꾸기. B·Y 2초: 나가기
// PC: 마우스(터치)를 누르고 있으면 시위를 당기고, 놓으면 발사. 마우스로 겨눈다.
// 과녁: 가까운(×1)·중간(×2)·먼(×3)·움직이는(×3). 점수 = 링 점수(1~10) × 10 × 배수. 풍선 50점, 황금 풍선 200점
// 게임에서는 import('./bonus_archery.js')로 불러 runArchery()를 부르고, bonus_archery.html은 따로 시험하는 페이지다.
import * as THREE from 'three';

export const ARCH_DUR=30, ARROWS=10;
const INTRO=3, GRAV=6, VMIN=12, VMAX=40, DRAW_MAX=0.5, ALEN=0.8, POOL=30, DOTS=20;
const NOCK=new THREE.Vector3(0,0.05,0.14);   // 활 기준 시위 가운데(쉴 때)
const FWD=new THREE.Vector3(0,0,-1);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, rnd=(a,b)=>a+Math.random()*(b-a);
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const cvs=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };
const FONT='"Noto Sans KR",system-ui,sans-serif', DFONT='"Black Han Sans","Noto Sans KR",sans-serif';
const RING_COL=['#ffffff','#ffffff','#22252b','#22252b','#2f8fe0','#2f8fe0','#e8322e','#e8322e','#ffd21f','#ffd21f'];
const tex=(c,rep)=>{ const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; if(rep){ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rep[0],rep[1]); } t.anisotropy=4; return t; };

let W=null;
function build(){
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(70,1,0.03,400); scene.add(camera);
  const arena=new THREE.Group(); scene.add(arena);   // 사대·과녁: VR에서는 처음 바라보는 쪽으로 돌린다
  const env=new THREE.Group(); arena.add(env);        // MR(내 공간)에서는 숨긴다
  scene.add(new THREE.HemisphereLight(0xeaf6ff,0x6a8a4a,1.4));
  const sun=new THREE.DirectionalLight(0xfff3dd,1.8); sun.position.set(-4,10,6); scene.add(sun);

  // 하늘
  env.add(new THREE.Mesh(new THREE.SphereGeometry(180,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
    vertexShader:'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'varying vec3 vP; void main(){ float h=vP.y; vec3 top=vec3(.3,.58,.94), hor=vec3(.8,.91,1.), low=vec3(.55,.72,.45); vec3 c=h>0.?mix(hor,top,smoothstep(0.,.45,h)):low; gl_FragColor=vec4(c,1.); }'})));
  // 잔디(깎은 줄무늬)
  { const c=cvs(256,256), x=c.getContext('2d'); for(let i=0;i<8;i++){ x.fillStyle=i%2?'#7cc35a':'#6cb64d'; x.fillRect(i*32,0,32,256); }
    for(let i=0;i<1600;i++){ x.fillStyle=`rgba(${rnd(30,90)|0},${rnd(100,150)|0},${rnd(20,50)|0},.28)`; x.fillRect(rnd(0,256),rnd(0,256),2,rnd(3,8)); }
    const g=new THREE.Mesh(new THREE.PlaneGeometry(240,240),new THREE.MeshStandardMaterial({map:tex(c,[50,50]),roughness:1})); g.rotation.x=-Math.PI/2; env.add(g); }
  const wood=new THREE.MeshStandardMaterial({color:0x9a6a3a,roughness:0.8}), darkWood=new THREE.MeshStandardMaterial({color:0x6b4426,roughness:0.85});
  const segMesh=(a,b,r,mat)=>{ const d=V3().subVectors(b,a), m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),8),mat); m.position.copy(a).addScaledVector(d,0.5); m.quaternion.setFromUnitVectors(V3(0,1,0),d.normalize()); return m; };
  // 사대(나무 발판)와 흰 사선
  { const c=cvs(256,256), x=c.getContext('2d'); for(let i=0;i<8;i++){ x.fillStyle=i%2?'#b98552':'#c99460'; x.fillRect(0,i*32,256,32); x.fillStyle='rgba(60,30,10,.35)'; x.fillRect(0,i*32,256,2); }
    const deck=new THREE.Mesh(new THREE.BoxGeometry(3.2,0.06,1.8),new THREE.MeshStandardMaterial({map:tex(c),roughness:0.8})); deck.position.set(0,-0.025,0.2); env.add(deck);
    const line=new THREE.Mesh(new THREE.PlaneGeometry(14,0.08),new THREE.MeshBasicMaterial({color:0xffffff})); line.rotation.x=-Math.PI/2; line.position.set(0,0.012,-0.75); env.add(line); }
  // 옆 울타리
  for(const sx of [-1,1]){ for(let z=1;z>=-23;z-=2){ const p=new THREE.Mesh(new THREE.BoxGeometry(0.1,1,0.1),wood); p.position.set(sx*7,0.5,z); env.add(p); }
    for(const y of [0.45,0.85]){ const r=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.08,24),wood); r.position.set(sx*7,y,-11); env.add(r); } }
  // 과녁 뒤 산울타리
  { const h=new THREE.Mesh(new THREE.BoxGeometry(40,2.4,1.6),new THREE.MeshStandardMaterial({color:0x3f8a3a,roughness:1})); h.position.set(0,1.2,-23.5); env.add(h);
    for(let i=0;i<26;i++){ const b=new THREE.Mesh(new THREE.SphereGeometry(rnd(0.7,1.1),10,8),new THREE.MeshStandardMaterial({color:i%2?0x4a9a40:0x3c8636,roughness:1})); b.position.set(-19+i*1.5,2.3+rnd(-0.1,0.2),-23.4+rnd(-0.3,0.3)); env.add(b); } }
  // 나무
  { const trunk=new THREE.CylinderGeometry(0.18,0.25,1.6,8), c1=new THREE.ConeGeometry(1.4,2.4,10), c2=new THREE.ConeGeometry(1.0,1.9,10);
    const tm=new THREE.MeshStandardMaterial({color:0x7a5030,roughness:1}), lm=[0x3f8f45,0x4fa64d,0x36803f].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:0.9}));
    for(let i=0;i<34;i++){ let x,z; if(i<22){ x=(i%2?1:-1)*rnd(9,28); z=rnd(-40,12); } else { x=rnd(-26,26); z=rnd(-42,-27); }
      const g=new THREE.Group(), s=rnd(0.9,1.6); g.position.set(x,0,z); g.scale.setScalar(s);
      const t=new THREE.Mesh(trunk,tm); t.position.y=0.8; g.add(t); const a=new THREE.Mesh(c1,lm[i%3]); a.position.y=2.4; g.add(a); const b=new THREE.Mesh(c2,lm[(i+1)%3]); b.position.y=3.5; g.add(b); env.add(g); } }
  // 먼 언덕과 구름
  [[-70,-110,45,0x86b56f],[10,-130,60,0x7aa86a],[80,-100,50,0x8fbf78],[-120,-30,40,0x93b98a],[120,-20,45,0x8ab58a],[0,140,70,0x8fbf88]].forEach(([x,z,r,c])=>{ const h=new THREE.Mesh(new THREE.SphereGeometry(r,24,12),new THREE.MeshStandardMaterial({color:c,roughness:1})); h.scale.y=0.32; h.position.set(x,-2,z); env.add(h); });
  { const c=cvs(256,256), x=c.getContext('2d'); for(let i=0;i<14;i++){ const px=rnd(60,196), py=rnd(90,170), r=rnd(30,70), gr=x.createRadialGradient(px,py,0,px,py,r); gr.addColorStop(0,'rgba(255,255,255,.7)'); gr.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gr; x.fillRect(0,0,256,256); }
    const t=new THREE.CanvasTexture(c); for(let i=0;i<16;i++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,opacity:0.9})); const a=rnd(-2.6,-0.5)+(i%4===0?Math.PI:0), R=rnd(50,110); sp.position.set(Math.cos(a)*R,rnd(18,36),Math.sin(a)*R); sp.scale.setScalar(rnd(22,40)); env.add(sp); } }
  // 깃발 줄 (과녁길 양옆)
  { const cols=['#ff6b6b','#ffc928','#4fb3ff','#6fd36b','#b58cff'], pos=[], col=[];
    for(const sx of [-1,1]) for(let i=0;i<6;i++){ const p0=V3(sx*7,2.6,1-i*4), p1=V3(sx*7,2.6,-3-i*4);
      for(let k=0;k<8;k++){ const u0=k/8, u1=(k+0.8)/8, sag=u=>-Math.sin(u*Math.PI)*0.5; const a=p0.clone().lerp(p1,u0), b=p0.clone().lerp(p1,u1); a.y+=sag(u0); b.y+=sag(u1); const m=a.clone().lerp(b,0.5); m.y-=0.35;
        pos.push(a.x,a.y,a.z,b.x,b.y,b.z,m.x,m.y,m.z); const cc=new THREE.Color(cols[(i*8+k)%5]); for(let v=0;v<3;v++) col.push(cc.r,cc.g,cc.b); } }
    for(const sx of [-1,1]) for(let i=0;i<7;i++){ const p=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,2.7,6),darkWood); p.position.set(sx*7,1.35,1-i*4); env.add(p); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); geo.computeVertexNormals();
    env.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:0.7}))); }

  // 과녁
  const faceMat=(()=>{ const c=cvs(512,512), x=c.getContext('2d');
    for(let i=0;i<10;i++){ const r=(10-i)/10*254; x.fillStyle=RING_COL[i]; x.beginPath(); x.arc(256,256,r,0,7); x.fill(); x.lineWidth=2.5; x.strokeStyle=(i===2||i===3)?'#ffffff':'#22252b'; x.stroke(); }
    x.strokeStyle='#22252b'; x.lineWidth=1.5; x.beginPath(); x.arc(256,256,12.7,0,7); x.stroke(); x.beginPath(); x.moveTo(249,256); x.lineTo(263,256); x.moveTo(256,249); x.lineTo(256,263); x.stroke();
    return new THREE.MeshStandardMaterial({map:tex(c),roughness:0.7}); })();
  const straw=(()=>{ const c=cvs(256,256), x=c.getContext('2d'); x.fillStyle='#d8b25a'; x.fillRect(0,0,256,256);
    for(let i=0;i<900;i++){ x.strokeStyle=Math.random()<0.5?'rgba(150,105,40,.5)':'rgba(255,230,150,.6)'; x.lineWidth=rnd(1,2.5); const px=rnd(0,256), py=rnd(0,256), a=rnd(-0.4,0.4); x.beginPath(); x.moveTo(px,py); x.lineTo(px+Math.cos(a)*rnd(10,30),py+Math.sin(a)*rnd(10,30)); x.stroke(); }
    return new THREE.MeshStandardMaterial({map:tex(c),roughness:1}); })();
  const sign=(str,w=1.0,h=0.36)=>{ const c=cvs(512,184), x=c.getContext('2d'); x.fillStyle='#fff8e6'; x.beginPath(); x.roundRect(6,6,500,172,30); x.fill(); x.strokeStyle='#6b4426'; x.lineWidth=10; x.stroke();
    x.fillStyle='#3a2a1a'; x.font=`400 92px ${DFONT}`; x.textAlign='center'; x.textBaseline='middle'; x.fillText(str,256,96);
    return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex(c),toneMapped:false})); };
  function makeTarget(R,label,mult,mover=false){ const g=new THREE.Group(), tilt=new THREE.Group(); g.add(tilt); const H=R+0.16, cy=mover?1.15:Math.max(1.25,H+0.45);
    tilt.position.set(0,cy,0); tilt.rotation.x=mover?0:-0.12; tilt.userData.rx=tilt.rotation.x;
    const boss=new THREE.Mesh(new THREE.BoxGeometry(2*H,2*H,0.32),straw); boss.position.z=-0.16; tilt.add(boss);
    const face=new THREE.Mesh(new THREE.CircleGeometry(R,64),faceMat); face.position.z=0.004; tilt.add(face);
    if(!mover){ for(const sx of [-1,1]) g.add(segMesh(V3(sx*H*0.85,0,0.25),V3(sx*H*0.6,cy+H*0.7,-0.25),0.045,wood)); g.add(segMesh(V3(0,0,-1.0),V3(0,cy+H*0.6,-0.35),0.045,wood));
      const s=sign(label); s.position.set(0,0.36,0.32); g.add(s); g.add(segMesh(V3(0,0,0.3),V3(0,0.2,0.3),0.03,darkWood)); }
    else { const cart=new THREE.Mesh(new THREE.BoxGeometry(0.7,0.25,0.5),new THREE.MeshStandardMaterial({color:0xe8423a,roughness:0.5})); cart.position.y=0.16; g.add(cart);
      for(const sx of [-1,1]) for(const sz of [-1,1]){ const wh=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,0.05,14),darkWood); wh.rotation.z=Math.PI/2; wh.position.set(sx*0.3,0.07,sz*0.18); g.add(wh); }
      g.add(segMesh(V3(0,0.28,-0.1),V3(0,cy-H+0.05,-0.1),0.035,darkWood)); const s=sign(label,0.9,0.32); s.position.set(0,cy+H+0.24,0); g.add(s); }
    return {g,tilt,R,H,mult,label,wob:0,mover}; }
  const targets=[ makeTarget(0.5,'7m ×1',1), makeTarget(0.62,'12m ×2',2), makeTarget(0.78,'18m ×3',3) ];
  [[-2.6,-7],[0,-12],[2.9,-18]].forEach(([x,z],i)=>{ const T=targets[i]; T.g.position.set(x,0,z); T.g.lookAt(0,0,0); arena.add(T.g); });
  const mover=makeTarget(0.36,'움직여요 ×3',3,true); mover.g.position.set(0,0,-9.5); arena.add(mover.g); targets.push(mover);
  { const rail=new THREE.Mesh(new THREE.BoxGeometry(10,0.04,0.12),new THREE.MeshStandardMaterial({color:0x8a8f99,roughness:0.4,metalness:0.6})); rail.position.set(0,0.02,-9.5); env.add(rail);
    for(const sx of [-1,1]){ const st=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.3,0.3),new THREE.MeshStandardMaterial({color:0xffc928,roughness:0.6})); st.position.set(sx*5.05,0.15,-9.5); env.add(st); } }

  // 점수판·설명판
  const board=(w,h,cw,ch)=>{ const c=cvs(cw,ch), t=tex(c), m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,toneMapped:false})); return {c,t,m}; };
  const score=board(5,1.875,1024,384); score.m.position.set(0,4.4,-13.5); arena.add(score.m);
  { const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,3.5,8),darkWood); pole.position.set(-2.3,1.75,-13.6); env.add(pole); const p2=pole.clone(); p2.position.x=2.3; env.add(p2); }
  const legend=board(2.4,2.0,768,640); legend.m.position.set(-4.3,2.2,-6.2); legend.m.rotation.y=0.6; arena.add(legend.m);
  { const x=legend.c.getContext('2d'); x.fillStyle='rgba(255,252,240,.95)'; x.beginPath(); x.roundRect(6,6,756,628,40); x.fill(); x.strokeStyle='#6b4426'; x.lineWidth=10; x.stroke();
    x.fillStyle='#3a2a1a'; x.font=`400 56px ${DFONT}`; x.textAlign='center'; x.fillText('이렇게 쏴요',384,80);
    x.textAlign='left'; x.font=`700 33px ${FONT}`; x.fillStyle='#3a2a1a';
    ['① 한 손으로 활을 잡아요','② 다른 손을 시위에 대고 검지 버튼 꾹','③ 뒤로 쭉 당겼다가 놓으면 발사!'].forEach((s,i)=>x.fillText(s,44,150+i*54));
    x.font=`500 26px ${FONT}`; x.fillStyle='#7a6a5a'; x.fillText('화살 10발 · 30초 · A·X 버튼: 활 든 손 바꾸기',44,318);
    x.strokeStyle='#e0d2bb'; x.lineWidth=3; x.beginPath(); x.moveTo(40,346); x.lineTo(728,346); x.stroke();
    const rows=[['7m 과녁','×1'],['12m 과녁','×2'],['18m · 움직이는 과녁','×3'],['풍선','50점'],['황금 풍선','200점']];
    x.font=`700 32px ${FONT}`; rows.forEach(([a,b],i)=>{ const y=394+i*50; x.fillStyle='#3a2a1a'; x.fillText(a,44,y); x.fillStyle='#e8322e'; x.textAlign='right'; x.fillText(b,724,y); x.textAlign='left'; });
    legend.t.needsUpdate=true; }

  // 풍선
  const balloons=[]; const bGeo=new THREE.SphereGeometry(0.24,20,14);
  for(let i=0;i<8;i++){ const g=new THREE.Group(), mat=new THREE.MeshStandardMaterial({color:0xff6b6b,roughness:0.25,metalness:0.05}); const b=new THREE.Mesh(bGeo,mat); b.scale.y=1.15; g.add(b);
    const k=new THREE.Mesh(new THREE.ConeGeometry(0.035,0.05,8),mat); k.position.y=-0.29; k.rotation.x=Math.PI; g.add(k);
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0,-0.31,0),V3(0.04,-0.7,0),V3(-0.03,-1.1,0)]),new THREE.LineBasicMaterial({color:0x666666})));
    g.visible=false; arena.add(g); balloons.push({g,mat,on:false,gold:false,vy:0.6,ph:0,x0:0}); }

  // 활
  function makeBow(){ const g=new THREE.Group();
    const riserM=new THREE.MeshStandardMaterial({color:0x8a4b22,roughness:0.45}), limbM=new THREE.MeshStandardMaterial({color:0x22305a,roughness:0.3,metalness:0.25}), gold=new THREE.MeshStandardMaterial({color:0xffc928,roughness:0.3,metalness:0.6}), gripM=new THREE.MeshStandardMaterial({color:0x2b2b2b,roughness:0.9});
    const lo=new THREE.Mesh(new THREE.BoxGeometry(0.032,0.17,0.05),riserM); lo.position.set(0,-0.055,0); g.add(lo);
    const hi=new THREE.Mesh(new THREE.BoxGeometry(0.032,0.15,0.05),riserM); hi.position.set(0,0.155,0); g.add(hi);
    const br=new THREE.Mesh(new THREE.BoxGeometry(0.02,0.08,0.05),riserM); br.position.set(0.026,0.05,0); g.add(br);   // 화살이 지나가는 창
    const shelf=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.008,0.03),gold); shelf.position.set(0.006,0.034,0); g.add(shelf);
    const grip=new THREE.Mesh(new THREE.CapsuleGeometry(0.022,0.07,4,10),gripM); grip.position.set(0,-0.04,0.012); g.add(grip);
    const curve=new THREE.CatmullRomCurve3([V3(0,0,0),V3(0,0.15,0.035),V3(0,0.3,0.095),V3(0,0.42,0.15),V3(0,0.47,0.14)]);
    const limbGeo=new THREE.TubeGeometry(curve,24,0.014,8); const capGeo=new THREE.SphereGeometry(0.016,10,8);
    const limbs=[]; for(const sy of [1,-1]){ const piv=new THREE.Group(); piv.position.set(0,0.05+sy*0.17,0); const m=new THREE.Mesh(limbGeo,limbM); m.scale.y=sy; piv.add(m); const cap=new THREE.Mesh(capGeo,gold); cap.position.set(0,sy*0.47,0.14); piv.add(cap); g.add(piv); limbs.push(piv); }
    const strM=new THREE.MeshStandardMaterial({color:0xfdfcf5,roughness:0.6,emissive:0x333333}), sGeo=new THREE.CylinderGeometry(0.0028,0.0028,1,5);
    const s1=new THREE.Mesh(sGeo,strM), s2=new THREE.Mesh(sGeo,strM); g.add(s1,s2);
    const glow=new THREE.Mesh(new THREE.SphereGeometry(0.03,14,10),new THREE.MeshBasicMaterial({color:0xffe14a,transparent:true,opacity:0.6,depthWrite:false,toneMapped:false})); g.add(glow);
    g.userData={limbs,s1,s2,glow}; return g; }
  // 화살 (원점 = 화살촉 끝, 몸통은 +Z 쪽. 즉 -Z 방향을 가리킨다)
  const AG={ shaft:new THREE.CylinderGeometry(0.0065,0.0065,ALEN-0.05,8).rotateX(Math.PI/2).translate(0,0,0.05+(ALEN-0.05)/2),
    head:new THREE.ConeGeometry(0.012,0.06,10).rotateX(-Math.PI/2).translate(0,0,0.03), nock:new THREE.CylinderGeometry(0.008,0.008,0.025,8).rotateX(Math.PI/2).translate(0,0,ALEN-0.005),
    vane:new THREE.PlaneGeometry(0.028,0.1).rotateX(-Math.PI/2).translate(0.02,0,ALEN-0.09) };
  const AM={ shaft:new THREE.MeshStandardMaterial({color:0xf4f1ea,roughness:0.5}), head:new THREE.MeshStandardMaterial({color:0xb8c0cc,roughness:0.25,metalness:0.8}), nock:new THREE.MeshStandardMaterial({color:0xff7a1a,roughness:0.5}),
    vA:new THREE.MeshStandardMaterial({color:0x22c3ff,roughness:0.6,side:THREE.DoubleSide}), vB:new THREE.MeshStandardMaterial({color:0xff4f9a,roughness:0.6,side:THREE.DoubleSide}) };
  function makeArrow(){ const g=new THREE.Group(); g.add(new THREE.Mesh(AG.shaft,AM.shaft),new THREE.Mesh(AG.head,AM.head),new THREE.Mesh(AG.nock,AM.nock));
    for(let i=0;i<3;i++){ const v=new THREE.Mesh(AG.vane,i?AM.vA:AM.vB); v.rotation.z=i*Math.PI*2/3; g.add(v); } return g; }
  const bow=makeBow(); scene.add(bow);
  const nocked=makeArrow(); bow.add(nocked);
  const handArrow=makeArrow(); scene.add(handArrow);
  const glove=new THREE.Mesh(new THREE.SphereGeometry(0.035,14,10),new THREE.MeshStandardMaterial({color:0xffd9b8,roughness:0.6})); scene.add(glove);
  const arrows=[]; for(let i=0;i<POOL;i++){ const m=makeArrow(); m.visible=false; scene.add(m); arrows.push({m,state:'off',p:V3(),v:V3(),t:0,when:0}); }
  // 겨냥 점선
  const dots=new THREE.InstancedMesh(new THREE.SphereGeometry(0.016,8,6),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.75,toneMapped:false}),DOTS);
  dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dots.frustumCulled=false; scene.add(dots);
  // 조각 효과
  const PART_N=400, parts=new THREE.InstancedMesh(new THREE.SphereGeometry(0.03,6,5),new THREE.MeshBasicMaterial({toneMapped:false}),PART_N);
  parts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parts.frustumCulled=false; parts.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(PART_N*3),3); scene.add(parts);
  const PART=[]; for(let i=0;i<PART_N;i++) PART.push({on:false,p:V3(),v:V3(),t:0,life:1,s:1,g:0});

  // 시작 전 설명판 (VR에서 체험자 앞에 뜬다)
  const how=board(1.7,1.12,1024,676); how.m.position.set(0,1.45,-1.9); how.m.material.depthTest=false; how.m.renderOrder=30; arena.add(how.m);   // 설명판은 늘 맨 앞에
  { const x=how.c.getContext('2d'); x.fillStyle='rgba(255,252,240,.97)'; x.beginPath(); x.roundRect(6,6,1012,664,48); x.fill(); x.strokeStyle='#6b4426'; x.lineWidth=12; x.stroke();
    x.textAlign='center'; x.fillStyle='#e8322e'; x.font=`400 40px ${DFONT}`; x.fillText('보너스 게임 · 화살 10발 · 30초',512,70);
    x.fillStyle='#1f2a44'; x.font=`400 76px ${DFONT}`; x.fillText('양궁 대회',512,150);
    x.textAlign='left'; x.fillStyle='#3a2a1a'; x.font=`700 38px ${FONT}`;
    ['① 한 손으로 활을 잡아요','② 다른 손을 시위에 대고 검지 버튼을 꾹','③ 뒤로 쭉 당겼다가 놓으면 발사!'].forEach((t,i)=>x.fillText(t,70,226+i*58));
    x.fillStyle='#e8322e'; x.font=`800 36px ${FONT}`; x.fillText('가운데 노란 곳 10점 · 먼 과녁일수록 ×2, ×3',70,418);
    x.fillStyle='#4a5568'; x.font=`700 34px ${FONT}`; x.fillText('풍선 50점 · 황금 풍선 200점',70,470); x.fillText('10발을 다 쏘거나 30초가 지나면 끝나요',70,520);
    x.textAlign='center'; x.beginPath(); x.roundRect(232,586,560,66,33); x.fillStyle='#e8322e'; x.fill(); x.fillStyle='#fff'; x.font=`800 38px ${FONT}`; x.fillText('검지 버튼을 당기면 시작!',512,632);
    how.t.needsUpdate=true; }
  return {scene,camera,arena,env,targets,mover,balloons,score,how,bow,nocked,handArrow,glove,arrows,dots,parts,PART};
}

/* ---------- 실행 ---------- */
// renderer: 같이 쓰는 WebGLRenderer. onExit({score}): 끝나고 돌아갈 때. again: 끝 화면에 "다시 하기"도. ar: MR(내 공간) 세션이면 true
export async function runArchery({renderer,onExit,again=false,ar=false}){
  if(!W) W=build();
  const w=W, vrNow=()=>renderer.xr.isPresenting;
  const saved={tm:renderer.toneMapping,te:renderer.toneMappingExposure,sh:renderer.shadowMap.enabled,ca:renderer.getClearAlpha()};
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.0; renderer.shadowMap.enabled=false;
  w.env.visible=!ar; if(ar) renderer.setClearAlpha(0);
  const size=()=>{ const s=renderer.getSize(new THREE.Vector2()); w.camera.aspect=s.x/s.y; w.camera.updateProjectionMatrix(); }; size(); addEventListener('resize',size);
  document.body.classList.add('arch-on');
  const css=document.createElement('style'); css.textContent=`
    body.arch-on > *:not(#stage):not(.arch-ui):not(script):not(style){display:none!important}
    body.arch-on #stage canvas{cursor:none}
    .arch-ui{position:fixed;font-family:${FONT};z-index:50;color:#1f2a44}
    .arch-quit{bottom:calc(env(safe-area-inset-bottom,0px) + 16px);right:max(16px,env(safe-area-inset-right,0px));border:0;border-radius:999px;padding:12px 22px;font:800 17px ${FONT};background:#d8342a;color:#fff;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.25)}
    .arch-quit:focus-visible{outline:3px solid #2f8fe0;outline-offset:3px}
    .arch-top{top:calc(env(safe-area-inset-top,0px) + 12px);right:max(16px,env(safe-area-inset-right,0px));background:rgba(255,255,255,.88);border-radius:14px;padding:8px 14px;font:700 18px ${FONT};font-variant-numeric:tabular-nums}
    .arch-help{top:calc(env(safe-area-inset-top,0px) + 12px);left:max(16px,env(safe-area-inset-left,0px));background:rgba(255,255,255,.8);border-radius:12px;padding:8px 12px;font:500 14px ${FONT};max-width:calc(100% - 220px)}
    .arch-cross{width:30px;height:30px;margin:-15px 0 0 -15px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 2px rgba(30,40,70,.6);pointer-events:none;left:50%;top:50%}
    .arch-cross::after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#e8322e}
    .arch-pow{bottom:calc(env(safe-area-inset-bottom,0px) + 18px);left:50%;transform:translateX(-50%);width:min(260px,60vw);height:14px;border-radius:999px;background:rgba(255,255,255,.75);overflow:hidden;box-shadow:0 0 0 2px rgba(30,40,70,.35)}
    .arch-pow i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffd21f,#e8322e)}
    .arch-end{inset:0;display:grid;place-items:center;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));background:rgba(20,40,30,.35)}
    .arch-end .card{background:#fff;border-radius:26px;padding:28px;max-width:460px;width:100%;box-sizing:border-box;display:grid;gap:12px;box-shadow:0 20px 60px rgba(20,40,30,.3)}
    .arch-end .k{font:400 18px ${DFONT};color:#e8322e;letter-spacing:.06em}
    .arch-end h2{margin:0;font:400 46px/1.1 ${DFONT};color:#1f2a44}
    .arch-end p{margin:0;line-height:1.6;color:#4a5568;font-variant-numeric:tabular-nums}
    .arch-end .row{display:flex;flex-wrap:wrap;gap:10px}
    .arch-end button{font:700 17px ${FONT};border:0;border-radius:999px;padding:13px 22px;cursor:pointer;background:#e8322e;color:#fff}
    .arch-end button.g{background:#eef1f5;color:#1f2a44}
    .arch-end .how{display:grid;gap:6px;margin:0;padding:0;list-style:none;color:#1f2a44;line-height:1.5}
    .arch-end .how b{color:#e8322e}
    .arch-end button:focus-visible{outline:3px solid #2f8fe0;outline-offset:3px}`;
  document.head.appendChild(css);
  const mk=(cls,html='',tag='div')=>{ const d=document.createElement(tag); d.className='arch-ui '+cls; d.innerHTML=html; document.body.appendChild(d); return d; };
  // 나가기: 화면에는 오른쪽 아래 빨간 버튼 · VR에서는 왼손에 붙은 빨간 표시 (B·Y 버튼 2초 꾹 누르면 차오르며 나가요)
  const quitEl=mk('arch-quit','나가기','button'); quitEl.type='button'; quitEl.addEventListener('click',e=>{ e.stopPropagation(); exit(); });
  const qc=cvs(256,112), qt=new THREE.CanvasTexture(qc); qt.colorSpace=THREE.SRGBColorSpace;
  const quitTag=new THREE.Mesh(new THREE.PlaneGeometry(0.1,0.044),new THREE.MeshBasicMaterial({map:qt,transparent:true,depthTest:false,depthWrite:false,toneMapped:false})); quitTag.renderOrder=20; quitTag.visible=false; w.scene.add(quitTag);
  let qLast=-1;
  function drawQuit(p){ const k=Math.round(p*20); if(k===qLast) return; qLast=k; const x=qc.getContext('2d'); x.clearRect(0,0,256,112);
    x.beginPath(); x.roundRect(4,4,248,104,30); x.fillStyle='#d8342a'; x.fill(); if(p>0){ x.save(); x.clip(); x.fillStyle='#ffc928'; x.fillRect(4,92,248*p,16); x.restore(); }
    x.lineWidth=5; x.strokeStyle='#fff'; x.stroke(); x.fillStyle='#fff'; x.textAlign='center'; x.textBaseline='middle';
    x.font=`800 40px ${FONT}`; x.fillText('나가기',128,44); x.font=`700 20px ${FONT}`; x.fillText(p>0?'계속 누르고 있어요…':'B·Y 버튼 2초 꾹',128,84); qt.needsUpdate=true; }
  drawQuit(0);
  const _qq=new THREE.Quaternion(), _qe=new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.0,0,0));
  function placeQuit(){ quitTag.visible=false; if(!vrNow()) return; const ses=renderer.xr.getSession(), fr=renderer.xr.getFrame(), ref=renderer.xr.getReferenceSpace(); if(!ses||!fr||!ref) return;
    for(const src of ses.inputSources){ if(src.handedness!=='left') continue; const pz=fr.getPose(src.gripSpace||src.targetRaySpace,ref); if(!pz) continue;
      const P=pz.transform.position, O=pz.transform.orientation; _qq.set(O.x,O.y,O.z,O.w);
      quitTag.position.set(P.x,P.y,P.z).add(V3(0,0.07,0.09).applyQuaternion(_qq)); quitTag.quaternion.copy(_qq).multiply(_qe); quitTag.visible=true; } }
  const topEl=mk('arch-top'), helpEl=mk('arch-help','마우스를 누르고 있으면 시위를 당겨요 · 놓으면 발사! (오래 당길수록 멀리 날아가요)'), cross=mk('arch-cross'), powEl=mk('arch-pow','<i></i>'), powBar=powEl.firstChild;
  const desktop=!vrNow(); for(const el of [helpEl,cross,powEl]) el.hidden=!desktop;
  let endEl=null;

  // 소리
  let ac=null, master=null, noiseBuf=null, creak=null, music=null;
  try{ ac=new (window.AudioContext||window.webkitAudioContext)(); master=ac.createGain(); master.gain.value=0.8; master.connect(ac.destination);
    noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate); const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
    { const s=ac.createBufferSource(); s.buffer=noiseBuf; s.loop=true; const f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=650; f.Q.value=3; const g=ac.createGain(); g.gain.value=0; s.connect(f).connect(g).connect(master); s.start(); creak=g; }
  }catch(e){ ac=null; }
  const tone=(f0,f1,d,peak=0.12,type='sine',at=0)=>{ if(!ac) return; const t=ac.currentTime+at, o=ac.createOscillator(), g=ac.createGain(); o.type=type; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+d); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+d); o.connect(g).connect(master); o.start(t); o.stop(t+d+0.02); };
  const noise=(type,freq,d,peak)=>{ if(!ac) return; const t=ac.currentTime, s=ac.createBufferSource(); s.buffer=noiseBuf; const f=ac.createBiquadFilter(); f.type=type; f.frequency.value=freq; const g=ac.createGain(); g.gain.setValueAtTime(peak,t); g.gain.exponentialRampToValueAtTime(0.0001,t+d); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t+d+0.02); };
  const SFX={ nock:()=>{ tone(900,600,0.05,0.08,'triangle'); noise('highpass',2500,0.04,0.1); },
    twang:()=>{ tone(190,70,0.35,0.22,'triangle'); tone(380,140,0.16,0.07,'sawtooth'); noise('bandpass',1300,0.4,0.14); },
    thunk:()=>{ tone(150,55,0.16,0.32); noise('lowpass',900,0.12,0.4); }, ground:()=>noise('lowpass',450,0.15,0.18),
    pop:()=>{ tone(1400,450,0.08,0.15,'triangle'); noise('highpass',3000,0.08,0.3); },
    score:()=>{ tone(880,880,0.12,0.1,'triangle'); tone(1320,1320,0.18,0.1,'triangle',0.08); },
    ten:()=>{ [784,988,1175,1568,1976].forEach((f,i)=>tone(f,f,0.28,0.11,'triangle',i*0.08)); noise('bandpass',1700,1.3,0.14); },
    gold:()=>{ [988,1319,1568,1976].forEach((f,i)=>tone(f,f,0.2,0.1,'triangle',i*0.07)); },
    tick:()=>tone(1000,1000,0.06,0.08,'square'), go:()=>tone(1500,1500,0.35,0.12,'square') };
  // 경쾌한 배경 음악 (부드럽게 반복)
  if(ac){ const mel=[0,4,7,9,7,4,2,4, 5,9,12,9,7,5,4,2], bass=[0,0,5,5,7,7,0,0], root=440; let step=0, next=ac.currentTime+0.1; const bpm=0.17;
    music=setInterval(()=>{ while(next<ac.currentTime+0.25){ const n=mel[step%16]; if(step%2===0){ const f=root*Math.pow(2,n/12), o=ac.createOscillator(), g=ac.createGain(); o.type='triangle'; o.frequency.value=f; g.gain.setValueAtTime(0.0001,next); g.gain.exponentialRampToValueAtTime(0.03,next+0.01); g.gain.exponentialRampToValueAtTime(0.0001,next+bpm*1.8); o.connect(g).connect(master); o.start(next); o.stop(next+bpm*2); }
        if(step%4===0){ const b=root/4*Math.pow(2,bass[(step/4|0)%8]/12), o=ac.createOscillator(), g=ac.createGain(); o.type='sine'; o.frequency.value=b; g.gain.setValueAtTime(0.0001,next); g.gain.exponentialRampToValueAtTime(0.08,next+0.01); g.gain.exponentialRampToValueAtTime(0.0001,next+bpm*3.6); o.connect(g).connect(master); o.start(next); o.stop(next+bpm*4); }
        step++; next+=bpm; } },60); }

  // 점수판
  function drawBoard(text,sub,big=false){ const x=w.score.c.getContext('2d'); x.clearRect(0,0,1024,384);
    x.fillStyle='rgba(255,252,240,.94)'; x.beginPath(); x.roundRect(8,8,1008,368,60); x.fill(); x.strokeStyle='#6b4426'; x.lineWidth=14; x.stroke();
    x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#1f2a44'; x.font=`400 ${big?150:124}px ${DFONT}`; x.fillText(text,512,big?170:150);
    x.font=`700 52px ${FONT}`; x.fillStyle='#e8322e'; x.fillText(sub,512,big?310:292); w.score.t.needsUpdate=true; }
  // 떠오르는 점수 글자
  const pops=[];
  function popText(p,str,color,sz=1){ const c=cvs(512,160), x=c.getContext('2d'); x.font=`400 104px ${DFONT}`; x.textAlign='center'; x.textBaseline='middle'; x.lineWidth=16; x.strokeStyle='#fff'; x.strokeText(str,256,82); x.fillStyle=color; x.fillText(str,256,82);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,toneMapped:false})); s.renderOrder=10; s.position.copy(p);
    const k=(0.45+p.distanceTo(camPos)*0.07)*sz; s.scale.set(k*3.2/2,k*1/2,1); w.scene.add(s); pops.push({s,t:0}); }
  function burst(p,color,n=18,spd=2.2,grav=-3,life=0.7,size=1){ const c=new THREE.Color(color); for(let k=0;k<n;k++){ const i=w.PART.findIndex(a=>!a.on); if(i<0) break; const q=w.PART[i]; q.on=true; q.p.copy(p); q.v.set(rnd(-1,1),rnd(-0.6,1.2),rnd(-1,1)).normalize().multiplyScalar(spd*rnd(0.4,1)); q.t=0; q.life=life*rnd(0.7,1.2); q.g=grav; q.s=size*rnd(0.6,1.4); w.parts.setColorAt(i,c); } w.parts.instanceColor.needsUpdate=true; }
  function haptic(src,p,ms){ try{ src?.gamepad?.hapticActuators?.[0]?.pulse?.(p,ms); }catch(e){} }

  // 입력
  const mkHand=()=>({src:null,ok:false,pos:V3(),q:new THREE.Quaternion(),press:false,aPrev:false});
  const hands={left:mkHand(),right:mkHand()}; let bowHand='left';
  let mouse={x:0,y:0}, deskDraw=false;
  const kd=e=>{ if(e.code==='Escape') return exit(); if(state==='howto'&&(e.code==='Enter'||e.code==='Space')){ e.preventDefault(); beginGame(); return; } if(e.code==='Space'&&!e.repeat){ e.preventDefault(); startDesk(); } };
  const ku=e=>{ if(e.code==='Space') releaseDesk(); };
  const pm=e=>{ const r=renderer.domElement.getBoundingClientRect(); mouse.x=clamp((e.clientX-r.left)/r.width*2-1,-1,1); mouse.y=clamp(-((e.clientY-r.top)/r.height*2-1),-1,1); cross.style.left=e.clientX+'px'; cross.style.top=e.clientY+'px'; };
  const pd=e=>{ if(state==='howto') return; if(e.target.closest&&(e.target.closest('.arch-end')||e.target.closest('.arch-quit'))) return; pm(e); startDesk(); };
  const pu=()=>releaseDesk();
  const cm=e=>e.preventDefault();
  addEventListener('keydown',kd); addEventListener('keyup',ku); addEventListener('pointermove',pm); addEventListener('pointerdown',pd); addEventListener('pointerup',pu); addEventListener('pointercancel',pu); addEventListener('contextmenu',cm);

  // 상태
  let state='howto', howT=performance.now(), doneT=0, T0=performance.now()/1000, score=0, shots=0, hits=0, tens=0, combo=0, calib=!vrNow(), exiting=false, endT=0, trigPrev=false, lastCount=0;
  let drawing=false, pull=0, prevPull=0, cool=0, vib=0, balloonT=2, subMsg='', subT=0;
  const now=()=>performance.now()/1000-T0;
  const camPos=V3(), tmp=V3(), tmp2=V3(), m4=new THREE.Matrix4(), dummy=new THREE.Object3D(), _q=new THREE.Quaternion(), _a=V3(), _b=V3();
  // 지난 판 정리
  for(const a of w.arrows){ a.state='off'; a.m.visible=false; w.scene.add(a.m); }
  for(const b of w.balloons){ b.on=false; b.g.visible=false; } for(const p of w.PART) p.on=false;
  for(const T of w.targets){ T.wob=0; }
  w.arena.position.set(0,0,0); w.arena.rotation.set(0,0,0); w.arena.updateMatrixWorld(true); w.camera.position.set(0,1.5,0); w.camera.rotation.set(0,0,0);
  const local=(x,y,z)=>w.arena.localToWorld(V3(x,y,z));

  function startDesk(){ if(vrNow()||state!=='play'||cool>0||shots>=ARROWS) return; deskDraw=true; drawing=true; pull=0; SFX.nock(); }
  function releaseDesk(){ if(!deskDraw) return; deskDraw=false; release(); }
  function release(){ if(!drawing) return; drawing=false; if(pull>0.09&&state==='play') fire(); pull=0; }
  const deskStart=V3(), deskDir=V3(0,0,-1);   // PC: 화살은 조준선(화면 가운데 눈높이)에서 나간다
  function fire(){ if(shots>=ARROWS) return; const k=clamp(pull/DRAW_MAX,0,1), speed=lerp(VMIN,VMAX,Math.pow(k,0.8));
    w.bow.updateMatrixWorld(true); const start=V3(); let dir;
    if(vrNow()){ w.nocked.getWorldPosition(start); dir=FWD.clone().applyQuaternion(w.bow.getWorldQuaternion(_q)).normalize(); } else { start.copy(deskStart); dir=deskDir.clone(); }
    let a=w.arrows.find(x=>x.state==='off'); if(!a){ a=w.arrows.reduce((m,x)=>x.state!=='fly'&&(!m||x.when<m.when)?x:m,null); if(!a) return; }
    w.scene.add(a.m); a.m.scale.setScalar(1); a.state='fly'; a.t=0; a.when=now(); a.p.copy(start); a.v.copy(dir).multiplyScalar(speed); a.m.position.copy(start); a.m.quaternion.setFromUnitVectors(FWD,dir); a.m.visible=true;
    shots++; cool=0.4; vib=1; SFX.twang();
    const bh=hands[bowHand], dh=hands[bowHand==='left'?'right':'left']; haptic(bh.src,0.8,70); haptic(dh.src,0.5,40); }
  function trajectory(start,dir,speed){ let i=0; if(drawing&&pull>0.05&&state==='play'){ const st=0.3/speed;
      for(;i<DOTS;i++){ const t=(i+1)*st; tmp.copy(start).addScaledVector(dir,speed*t); tmp.y-=0.5*GRAV*t*t; if(tmp.y<0) break; dummy.position.copy(tmp); dummy.scale.setScalar(1-i/DOTS*0.6); dummy.updateMatrix(); w.dots.setMatrixAt(i,dummy.matrix); } }
    for(;i<DOTS;i++){ dummy.scale.setScalar(0); dummy.updateMatrix(); w.dots.setMatrixAt(i,dummy.matrix); } w.dots.instanceMatrix.needsUpdate=true; }

  function hitTarget(T,p0,p1){ T.tilt.updateMatrixWorld(true); _a.copy(p0); T.tilt.worldToLocal(_a); _b.copy(p1); T.tilt.worldToLocal(_b);
    if(!(_a.z>0&&_b.z<=0)) return null; const u=_a.z/(_a.z-_b.z), x=lerp(_a.x,_b.x,u), y=lerp(_a.y,_b.y,u);
    if(Math.abs(x)>T.H||Math.abs(y)>T.H) return null; const r=Math.hypot(x,y); const ring=r<=T.R?clamp(10-Math.floor(r/T.R*10),1,10):0;
    return {u,ring,T,pt:V3().lerpVectors(p0,p1,u)}; }
  function stick(a,parent,pt,dir,depth){ a.m.position.copy(pt).addScaledVector(dir,depth); a.m.quaternion.setFromUnitVectors(FWD,dir); a.m.updateMatrixWorld(true); parent.attach(a.m); a.state='stuck'; a.when=now(); }
  function onTargetHit(a,h,dir){ stick(a,h.T.tilt,h.pt,dir,0.07); h.T.wob=1; SFX.thunk(); const src=hands[bowHand].src; haptic(src,0.3,40);
    const top=h.pt.clone().add(tmp.set(0,0.35,0));
    if(h.ring===0){ combo=0; popText(top,'아깝다!','#7a6a5a'); burst(h.pt,0xd8b25a,10,1.4,-4,0.5,0.8); subMsg='과녁 바깥 짚단이에요'; subT=1.6; return; }
    const pts=h.ring*10*h.T.mult; score+=pts; hits++; combo++;
    const col=h.ring>=9?'#e0a100':h.ring>=7?'#e8322e':h.ring>=5?'#2f8fe0':'#22252b';
    burst(h.pt,RING_COL[h.ring-1]==='#ffffff'?0xdddddd:new THREE.Color(RING_COL[h.ring-1]).getHex(),16,1.8,-3,0.6,1);
    if(h.ring===10){ tens++; SFX.ten(); popText(top.clone().add(tmp.set(0,0.4,0)),'정중앙!','#e8322e',1.2); burst(h.pt,0xffd21f,40,3.2,-2,1.1,1.3); burst(h.pt,0xff6b6b,24,2.6,-2,1,1.1); burst(h.pt,0x4fb3ff,24,2.6,-2,1,1.1); }
    else SFX.score();
    popText(top,`+${pts}`,col); subMsg=`${h.ring}점 × ${h.T.mult}배 = ${pts}점`; subT=1.8; }
  function hitBalloon(b,p0,p1){ b.g.getWorldPosition(tmp2); _a.subVectors(p1,p0); const L2=_a.lengthSq(); const u=L2>0?clamp(_b.subVectors(tmp2,p0).dot(_a)/L2,0,1):0; _b.copy(p0).addScaledVector(_a,u); return _b.distanceTo(tmp2)<0.3?u:-1; }
  function popBalloon(b){ b.on=false; b.g.visible=false; b.g.getWorldPosition(tmp2); SFX.pop(); if(b.gold) SFX.gold();
    const pts=b.gold?200:50; score+=pts; hits++; combo++; burst(tmp2,b.gold?0xffd21f:b.mat.color.getHex(),b.gold?40:22,2.6,-3,0.7,1.1); popText(tmp2.clone().add(V3(0,0.4,0)),`+${pts}`,b.gold?'#e0a100':'#e8322e'); subMsg=b.gold?'황금 풍선 200점!':'풍선 50점'; subT=1.6; }
  function spawnBalloon(){ const b=w.balloons.find(x=>!x.on); if(!b) return; const gold=now()-INTRO>10&&Math.random()<0.14;
    b.on=true; b.gold=gold; b.vy=rnd(0.45,0.75); b.ph=rnd(0,6); b.x0=rnd(-5.5,5.5); b.g.position.set(b.x0,0.4,rnd(-15,-8.5)); b.g.visible=true;
    if(gold){ b.mat.color.setHex(0xffc928); b.mat.metalness=0.7; b.mat.emissive.setHex(0x6a4400); } else { b.mat.color.setHex([0xff6b6b,0x4fb3ff,0x6fd36b,0xb58cff,0xff9ec7][Math.random()*5|0]); b.mat.metalness=0.05; b.mat.emissive.setHex(0x000000); } }

  function finish(){ state='end'; endT=now(); drawing=false; deskDraw=false; pull=0;
    const rank=score>=1500?'신궁 탄생!':score>=900?'명사수!':score>=400?'꼬마 궁수!':'다음엔 더 잘할 수 있어요!';
    drawBoard(`${score}점`,rank,true); SFX.gold();
    if(!vrNow()){ cross.hidden=true; powEl.hidden=true; helpEl.hidden=true;
      endEl=mk('arch-end',`<div class="card"><div class="k">양궁 끝</div><h2>${score}점</h2><p>${rank}<br>쏜 화살 ${shots}/${ARROWS}발 · 맞힌 화살 ${hits}발 · 정중앙 ${tens}번</p><div class="row">${again?'<button type="button" class="g" data-a="again">다시 하기</button>':''}<button type="button" data-a="exit">${again?'처음으로':'돌아가기'}</button></div></div>`);
      endEl.addEventListener('click',e=>{ const a=e.target.closest('button')?.dataset.a; if(a==='exit') exit(); else if(a==='again') restart(); }); }
    else drawBoard(`${score}점`,rank+' · 검지 버튼: 돌아가기',true); }
  function cleanup(){ removeEventListener('keydown',kd); removeEventListener('keyup',ku); removeEventListener('pointermove',pm); removeEventListener('pointerdown',pd); removeEventListener('pointerup',pu); removeEventListener('pointercancel',pu); removeEventListener('contextmenu',cm); removeEventListener('resize',size);
    for(const el of [topEl,helpEl,cross,powEl,endEl,css,quitEl,howEl]) el?.remove(); w.scene.remove(quitTag); qt.dispose(); quitTag.material.dispose(); quitTag.geometry.dispose(); document.body.classList.remove('arch-on');
    if(music) clearInterval(music); if(ac){ try{ ac.close(); }catch(e){} }
    for(const p of pops){ w.scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); } pops.length=0;
    renderer.setAnimationLoop(null); renderer.toneMapping=saved.tm; renderer.toneMappingExposure=saved.te; renderer.shadowMap.enabled=saved.sh; renderer.setClearAlpha(saved.ca); }
  function exit(){ if(exiting) return; exiting=true; const res={score,shots,hits,tens}; cleanup(); onExit&&onExit(res); }
  function restart(){ cleanup(); runArchery({renderer,onExit,again,ar}); }

  drawBoard('준비!','시위를 당겨 과녁을 맞혀요!');
  // 시작 전 설명창: 화면은 카드와 시작 단추, VR은 앞에 뜬 설명판(검지 버튼으로 시작)
  let howEl=null;
  if(!vrNow()){ cross.hidden=true; helpEl.hidden=true; powEl.hidden=true;
    howEl=mk('arch-end',`<div class="card"><div class="k">보너스 게임 · 화살 10발 · 30초</div><h2>양궁 대회</h2><p>마우스를 누르고 있으면 시위를 당기고, 놓으면 화살이 날아가요. 오래 당길수록 멀리 날아가요.</p><ul class="how"><li>가운데 노란 곳이 <b>10점</b></li><li>먼 과녁일수록 점수가 <b>×2, ×3</b></li><li>풍선 <b>50점</b> · 황금 풍선 <b>200점</b></li><li>10발을 다 쏘거나 30초가 지나면 끝나요</li></ul><div class="row"><button type="button" data-a="go">시작!</button></div></div>`);
    howEl.addEventListener('click',e=>{ if(e.target.closest('button')?.dataset.a==='go') beginGame(); }); setTimeout(()=>howEl?.querySelector('button')?.focus(),50); }
  function beginGame(){ if(state!=='howto') return; state='intro'; T0=performance.now()/1000; lastCount=0; howEl?.remove(); howEl=null; w.how.m.visible=false;
    if(!vrNow()){ cross.hidden=false; helpEl.hidden=false; powEl.hidden=false; } SFX.tick(); }
  const ray=new THREE.Raycaster(), clock=new THREE.Clock(); let frame=0, quitHold=0;
  const bu=w.bow.userData, TIP=[V3(0,0.47,0.14),V3(0,-0.47,0.14)];
  renderer.setAnimationLoop(()=>{
    if(state==='howto') T0=performance.now()/1000;   // 설명을 읽는 동안은 시간이 가지 않는다
    w.how.m.visible=state==='howto'&&vrNow();
    const dt=Math.min(clock.getDelta(),0.05), vr=vrNow(), t=now(); frame++;
    { let b=false; if(vr) for(const src of renderer.xr.getSession().inputSources) if(src.gamepad?.buttons?.[5]?.pressed) b=true;   // B·Y 2초: 나가기
      quitHold=b?(quitHold||performance.now()):0; if(b&&frame%12===0) for(const s of renderer.xr.getSession().inputSources) haptic(s,0.25,40);
      if(quitHold&&performance.now()-quitHold>=2000) exit();
      drawQuit(quitHold?Math.min(1,(performance.now()-quitHold)/2000):0); placeQuit(); }
    if(exiting) return;
    if(vr&&!calib){ const fr=renderer.xr.getFrame(), ref=renderer.xr.getReferenceSpace(), vp=fr&&ref&&fr.getViewerPose(ref);
      if(vp){ const p=vp.transform.position, o=vp.transform.orientation; _q.set(o.x,o.y,o.z,o.w); const f=V3(0,0,-1).applyQuaternion(_q); w.arena.position.set(p.x,0,p.z); w.arena.rotation.y=Math.atan2(-f.x,-f.z); w.arena.updateMatrixWorld(true); calib=true; } }
    w.camera.getWorldPosition(camPos);
    cool=Math.max(0,cool-dt); vib=Math.max(0,vib-dt*3);
    const B=w.bow; let aimStart=null, aimDir=null;
    if(vr){ const ses=renderer.xr.getSession(), fr=renderer.xr.getFrame(), ref=renderer.xr.getReferenceSpace();
      for(const h of Object.values(hands)) h.ok=false;
      for(const src of ses.inputSources){ const h=hands[src.handedness]; if(!h||!src.gamepad||!fr) continue; h.src=src;
        const pose=fr.getPose(src.gripSpace||src.targetRaySpace,ref); if(pose){ const P=pose.transform.position, O=pose.transform.orientation; h.pos.set(P.x,P.y,P.z); h.q.set(O.x,O.y,O.z,O.w); h.ok=true; }
        const bt=src.gamepad.buttons; h.press=!!(bt[0]?.pressed||bt[1]?.pressed);
        const a=!!bt[4]?.pressed; if(a&&!h.aPrev&&state!=='end'){ bowHand=bowHand==='left'?'right':'left'; drawing=false; pull=0; haptic(src,0.4,50); SFX.tick(); } h.aPrev=a; }
      const BH=hands[bowHand], DH=hands[bowHand==='left'?'right':'left'];
      B.visible=BH.ok; B.scale.setScalar(1);
      if(BH.ok){ B.position.copy(BH.pos);
        if(drawing&&DH.ok){ tmp.subVectors(BH.pos,DH.pos); if(tmp.lengthSq()<0.0025) tmp.copy(FWD).applyQuaternion(BH.q); tmp.normalize();
          tmp2.set(0,1,0).applyQuaternion(BH.q); tmp2.addScaledVector(tmp,-tmp2.dot(tmp)).normalize(); const z=tmp.clone().negate(), x=V3().crossVectors(tmp2,z);
          m4.makeBasis(x,tmp2,z); B.quaternion.setFromRotationMatrix(m4); }
        else B.quaternion.copy(BH.q);
        B.updateMatrixWorld(true); }
      if(BH.ok&&DH.ok){ const loc=B.worldToLocal(DH.pos.clone()), near=loc.distanceTo(NOCK)<0.28;
        if(!drawing&&DH.press&&near&&cool<=0&&state==='play'&&shots<ARROWS){ drawing=true; pull=0; SFX.nock(); haptic(DH.src,0.6,40); }
        if(drawing){ if(!DH.press) release(); else pull=clamp(loc.z-NOCK.z,0,DRAW_MAX); }
        bu.glow.material.opacity=!drawing&&near&&state==='play'?0.55+Math.sin(t*12)*0.3:!drawing&&state==='play'?0.22:0; }
      else { if(drawing) release(); bu.glow.material.opacity=0; }
      // 당기는 동안 손에 떨림
      if(drawing&&frame%4===0){ const k=pull/DRAW_MAX; haptic(DH.src,0.05+0.4*k,25); haptic(BH.src,0.03+0.15*k,25); }
      w.glove.visible=DH.ok; if(DH.ok) w.glove.position.copy(DH.pos);
      w.handArrow.visible=DH.ok&&!drawing&&cool<=0&&state==='play'&&shots<ARROWS; if(w.handArrow.visible){ w.handArrow.quaternion.copy(DH.q); w.handArrow.position.copy(DH.pos).addScaledVector(tmp.copy(FWD).applyQuaternion(DH.q),-(ALEN-0.06)); }
      if(state==='end'){ const trig=hands.left.press||hands.right.press; if(t-endT>1.5&&trig&&!trigPrev) exit(); trigPrev=trig; }
      if(state==='howto'){ const trig=hands.left.press||hands.right.press; if(performance.now()-howT>1000&&trig&&!trigPrev) beginGame(); trigPrev=trig; } }
    else { // 화면: 마우스로 둘러보며 겨누기
      w.camera.rotation.set(mouse.y*0.3,-mouse.x*0.55,0,'YXZ'); w.camera.updateMatrixWorld();
      ray.setFromCamera({x:mouse.x,y:mouse.y},w.camera); const aim=ray.ray.at(25,V3()); deskDir.copy(ray.ray.direction); deskStart.copy(ray.ray.origin).addScaledVector(deskDir,0.5).y-=0.06;
      B.visible=true; B.scale.setScalar(0.42); B.position.copy(V3(-0.2,-0.19,-0.55).applyMatrix4(w.camera.matrixWorld));
      tmp.subVectors(aim,B.position).normalize(); tmp2.set(0,1,0).applyQuaternion(w.camera.quaternion); tmp2.addScaledVector(tmp,-tmp2.dot(tmp)).normalize();
      const z=tmp.clone().negate(), x=V3().crossVectors(tmp2,z); m4.makeBasis(x,tmp2,z); B.quaternion.setFromRotationMatrix(m4); B.rotateZ(0.22); B.updateMatrixWorld(true);
      if(deskDraw) pull=Math.min(DRAW_MAX,pull+dt*DRAW_MAX/0.9);
      w.glove.visible=false; w.handArrow.visible=false;
      bu.glow.material.opacity=0; powBar.style.width=(drawing?pull/DRAW_MAX*100:0)+'%'; }
    // 시위·팔·화살 모양
    { const k=pull/DRAW_MAX, flex=k*0.2; bu.limbs[0].rotation.x=flex; bu.limbs[1].rotation.x=-flex;
      const tT=TIP[0].clone().applyQuaternion(bu.limbs[0].quaternion).add(bu.limbs[0].position), tB=TIP[1].clone().applyQuaternion(bu.limbs[1].quaternion).add(bu.limbs[1].position);
      const np=V3(0,NOCK.y,NOCK.z+pull+Math.sin(t*70)*0.012*vib);
      const seg=(m,a,b)=>{ const d=V3().subVectors(b,a); m.position.copy(a).addScaledVector(d,0.5); m.scale.set(1,d.length(),1); m.quaternion.setFromUnitVectors(V3(0,1,0),d.normalize()); };
      seg(bu.s1,tT,np); seg(bu.s2,np,tB); bu.glow.position.copy(np);
      const showNock=state==='play'&&cool<=0&&shots<ARROWS&&(drawing||!vr); w.nocked.visible=showNock; w.nocked.position.set(0,NOCK.y,NOCK.z+pull-ALEN); }
    if(drawing){ if(vr){ w.nocked.updateMatrixWorld(true); aimStart=w.nocked.getWorldPosition(V3()); aimDir=FWD.clone().applyQuaternion(B.getWorldQuaternion(_q)); } else { aimStart=deskStart; aimDir=deskDir; } }
    trajectory(aimStart,aimDir,lerp(VMIN,VMAX,Math.pow(clamp(pull/DRAW_MAX,0,1),0.8)));
    if(creak&&ac){ const d=Math.max(0,pull-prevPull)/Math.max(dt,0.001); creak.gain.setTargetAtTime(drawing?clamp(d*0.12,0,0.07):0,ac.currentTime,0.03); } prevPull=pull;
    // 움직이는 과녁·흔들림
    w.mover.g.position.x=Math.sin(t*0.55)*4.3;
    for(const T of w.targets){ if(T.wob>0){ T.wob=Math.max(0,T.wob-dt*2.2); T.tilt.rotation.x=T.tilt.userData.rx+Math.sin(t*30)*0.04*T.wob; } }
    // 화살 날기
    for(const a of w.arrows){ if(a.state!=='fly') continue; a.t+=dt; const p0=_a.copy(a.p).clone(); a.v.y-=GRAV*dt; a.p.addScaledVector(a.v,dt);
      const dir=tmp.copy(a.v).normalize().clone(); a.m.position.copy(a.p); a.m.quaternion.setFromUnitVectors(FWD,dir);
      if(frame%2===0){ const q=w.PART.findIndex(x=>!x.on); if(q>=0){ const P=w.PART[q]; P.on=true; P.p.copy(a.p).addScaledVector(dir,-ALEN); P.v.set(0,0,0); P.t=0; P.life=0.35; P.g=0; P.s=0.5; w.parts.setColorAt(q,new THREE.Color(0xffffff)); w.parts.instanceColor.needsUpdate=true; } }
      let best=null; for(const T of w.targets){ const h=hitTarget(T,p0,a.p); if(h&&(!best||h.u<best.u)) best=h; }
      let bb=null, bu2=2; if(state==='play') for(const b of w.balloons){ if(!b.on) continue; const u=hitBalloon(b,p0,a.p); if(u>=0&&u<bu2){ bu2=u; bb=b; } }
      if(bb&&(!best||bu2<best.u)){ popBalloon(bb); continue; }   // 풍선은 터지고 화살은 계속 날아간다
      if(best){ if(state==='play') onTargetHit(a,best,dir); else stick(a,best.T.tilt,best.pt,dir,0.07); continue; }
      if(a.p.y<=0){ const u=p0.y/(p0.y-a.p.y); stick(a,w.arena,V3().lerpVectors(p0,a.p,u),dir,0.12); SFX.ground(); burst(a.m.getWorldPosition(V3()),0x7a5a3a,6,1,-5,0.4,0.6); combo=0; continue; }
      const lz=w.arena.worldToLocal(a.p.clone()); if(lz.z<-22.7&&lz.y<2.6&&lz.z>-24.3){ stick(a,w.arena,a.p.clone(),dir,0.05); SFX.thunk(); continue; }
      if(a.t>4){ a.state='off'; a.m.visible=false; } }
    // 풍선
    if(state==='play'){ balloonT-=dt; if(balloonT<=0){ balloonT=rnd(2.2,4); spawnBalloon(); } }
    for(const b of w.balloons){ if(!b.on) continue; b.g.position.y+=b.vy*dt; b.g.position.x=b.x0+Math.sin(t*0.9+b.ph)*0.5; b.g.rotation.z=Math.sin(t*1.3+b.ph)*0.15; if(b.g.position.y>7.5){ b.on=false; b.g.visible=false; } }
    // 조각
    let pi=0; for(const p of w.PART){ if(p.on){ p.t+=dt; p.v.y+=p.g*dt; p.v.multiplyScalar(1-1.5*dt); p.p.addScaledVector(p.v,dt); if(p.t>p.life) p.on=false; }
      dummy.position.copy(p.p); dummy.scale.setScalar(p.on?p.s*(1-p.t/p.life):0); dummy.updateMatrix(); w.parts.setMatrixAt(pi++,dummy.matrix); }
    w.parts.instanceMatrix.needsUpdate=true;
    // 진행
    const playT=t-INTRO;
    if(state==='intro'){ const n=Math.ceil(INTRO-t); if(n!==lastCount&&n>0){ lastCount=n; drawBoard(String(n),'시위를 당겨 과녁을 맞혀요!',true); SFX.tick(); }
      if(t>=INTRO){ state='play'; SFX.go(); balloonT=1.5; } }
    if(state==='play'){ subT-=dt; if(frame%3===0) drawBoard(`${score}점`,subT>0?subMsg:`남은 화살 ${ARROWS-shots}발 · ${Math.max(0,Math.ceil(ARCH_DUR-playT))}초`);
      if(shots>=ARROWS&&!drawing&&!w.arrows.some(a=>a.state==='fly')){ doneT+=dt; if(doneT>1.2) finish(); }   // 10발을 다 쏘고 마지막 화살이 꽂히면 끝
      if(state==='play'&&playT>=ARCH_DUR) finish(); }
    for(const p of pops){ p.t+=dt; p.s.position.y+=dt*0.5; p.s.material.opacity=1-Math.max(0,p.t-0.8)/0.6; }
    for(let i=pops.length-1;i>=0;i--) if(pops[i].t>1.4){ const p=pops[i]; w.scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); pops.splice(i,1); }
    topEl.textContent=`점수 ${score} · ${state==='howto'?'설명을 읽어요':state==='intro'?'곧 시작':state==='play'?`화살 ${ARROWS-shots}발 · ${Math.max(0,Math.ceil(ARCH_DUR-playT))}초`:'끝!'}`;
    renderer.render(w.scene,w.camera);
  });
  // 점검용
  window.__arch={ begin:()=>beginGame(), get t(){ return now(); }, get state(){ return state; }, get score(){ return {score,shots,hits,tens}; },
    seek:s=>{ T0=performance.now()/1000-s; }, aim:(x,y)=>{ mouse.x=x; mouse.y=y; }, draw:startDesk, release:releaseDesk, setPull:p=>{ pull=p; },
    aimAt:(i,dy=0)=>{ const T=w.targets[i]; for(let k=0;k<12;k++){ w.camera.rotation.set(mouse.y*0.3,-mouse.x*0.55,0,'YXZ'); w.camera.updateMatrixWorld(); const p=T.tilt.getWorldPosition(V3()).project(w.camera); mouse.x=clamp(p.x,-1,1); mouse.y=clamp(p.y+dy,-1,1); } return {x:mouse.x,y:mouse.y}; },
    target:i=>{ const T=w.targets[i]; const p=T.tilt.getWorldPosition(V3()).project(w.camera); return {x:p.x,y:p.y}; }, exit };
}
