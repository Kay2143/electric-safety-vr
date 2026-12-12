// 보너스 체험: 물총 대작전 (30초)
// 양손 모두 같은 물총(헷갈리지 않게). 꼬마 캐릭터를 맞혀 점수를 모은다. 시작 전에 설명판을 보여 주고 검지 버튼(화면은 시작 단추)으로 시작
//   불꽃이(불씨)  → 물로 끄면 100점
//   먼지돌이      → 50점,  황금별 → 300점
//   찌릿이(전기)  → 쏘면 안 된다! 물을 쏘면 "전기에는 물 금지!" -50점
// 게임에서는 import('./bonus_shoot.js')로 불러 runShoot()을 부르고, bonus_shoot.html은 따로 시험하는 페이지다.
import * as THREE from 'three';

export const SHOOT_DUR=30;
const INTRO=2.5, CS=1.5;   // CS: 캐릭터 크기 배율
const QUEST=/OculusBrowser|Quest|Pico/i.test(navigator.userAgent);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, rnd=(a,b)=>a+Math.random()*(b-a);
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const cvs=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };
const FONT='"Noto Sans KR",system-ui,sans-serif', DFONT='"Black Han Sans","Noto Sans KR",sans-serif';

const KIND={
  spark:{name:'찌릿이', r:0.45},
  flame:{name:'불꽃이', r:0.45},
  dust: {name:'먼지돌이', r:0.47},
  gold: {name:'황금별', r:0.47},
};

let W=null;
function build(renderer){
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(70,1,0.03,300);
  const rig=new THREE.Group(); scene.add(rig); rig.add(camera);
  const arena=new THREE.Group(); scene.add(arena);   // 무대: 처음에 체험자가 보는 쪽으로 돌려 놓는다
  const env=new THREE.Group(); arena.add(env);        // MR(내 공간)에서는 숨긴다

  scene.add(new THREE.HemisphereLight(0xfff4fb,0xb7a3c9,1.5));
  const sun=new THREE.DirectionalLight(0xffffff,1.6); sun.position.set(3,8,4); scene.add(sun);

  // 하늘: 파스텔 그라데이션
  env.add(new THREE.Mesh(new THREE.SphereGeometry(120,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
    vertexShader:'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'varying vec3 vP; void main(){ float h=vP.y; vec3 top=vec3(.47,.76,1.), mid=vec3(1.,.83,.93), low=vec3(1.,.92,.72); vec3 c=h>0.?mix(mid,top,smoothstep(0.,.55,h)):mix(mid,low,smoothstep(0.,-.3,h)); gl_FragColor=vec4(c,1.); }'})));
  // 바닥: 둥근 놀이 무대
  { const c=cvs(1024,1024), x=c.getContext('2d'); x.fillStyle='#bfe9b4'; x.fillRect(0,0,1024,1024);
    const cols=['#ffd6e7','#fff1b8','#cdeaff','#d9f7d0']; for(let r=9;r>=1;r--){ x.fillStyle=cols[r%4]; x.beginPath(); x.arc(512,512,r*54,0,7); x.fill(); }
    x.strokeStyle='rgba(255,255,255,.7)'; x.lineWidth=6; for(let a=0;a<16;a++){ x.beginPath(); x.moveTo(512,512); x.lineTo(512+Math.cos(a/16*6.283)*500,512+Math.sin(a/16*6.283)*500); x.stroke(); }
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace;
    const floor=new THREE.Mesh(new THREE.CircleGeometry(9,64),new THREE.MeshStandardMaterial({map:t,roughness:0.9})); floor.rotation.x=-Math.PI/2; env.add(floor);
    const grass=new THREE.Mesh(new THREE.RingGeometry(9,60,64),new THREE.MeshStandardMaterial({color:0x9ad88a,roughness:1})); grass.rotation.x=-Math.PI/2; grass.position.y=-0.01; env.add(grass); }
  // 무대 둘레 장식: 파스텔 기둥, 깃발 줄, 떠다니는 풍선, 구름
  const pastel=[0xff9ec7,0xffd36b,0x8fd0ff,0xa8e6a1,0xc9a8ff];
  const decoBalloons=[];
  for(let i=0;i<12;i++){ const a=i/12*Math.PI*2, R=10.5; const c=pastel[i%5];
    const p=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.45,3+((i%3)*0.8),20),new THREE.MeshStandardMaterial({color:c,roughness:0.5})); p.position.set(Math.cos(a)*R,(3+((i%3)*0.8))/2,Math.sin(a)*R); env.add(p);
    const top=new THREE.Mesh(new THREE.SphereGeometry(0.55,20,14),new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.4})); top.position.set(p.position.x,p.position.y*2+0.3,p.position.z); env.add(top); }
  { const flagCols=['#ff6b8b','#ffc928','#4fb3ff','#6fd36b','#b58cff']; const geo=new THREE.BufferGeometry(); const pos=[], col=[];
    for(let i=0;i<12;i++){ const a0=i/12*Math.PI*2, a1=(i+1)/12*Math.PI*2, R=10.5; const p0=V3(Math.cos(a0)*R,3.6,Math.sin(a0)*R), p1=V3(Math.cos(a1)*R,3.6,Math.sin(a1)*R);
      for(let k=0;k<7;k++){ const u0=k/7, u1=(k+0.8)/7, sag=u=>-Math.sin(u*Math.PI)*0.7; const a=p0.clone().lerp(p1,u0), b=p0.clone().lerp(p1,u1); a.y+=sag(u0); b.y+=sag(u1); const m=a.clone().lerp(b,0.5); m.y-=0.45;
        pos.push(a.x,a.y,a.z,b.x,b.y,b.z,m.x,m.y,m.z); const cc=new THREE.Color(flagCols[(i*7+k)%5]); for(let v=0;v<3;v++) col.push(cc.r,cc.g,cc.b); } }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); geo.computeVertexNormals();
    env.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:0.7}))); }
  for(let i=0;i<10;i++){ const g=new THREE.Group(); const b=new THREE.Mesh(new THREE.SphereGeometry(0.45,20,16),new THREE.MeshStandardMaterial({color:pastel[i%5],roughness:0.25,metalness:0.05})); b.scale.y=1.15; g.add(b);
    const s=new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0,-0.52,0),V3(0.05,-1.2,0),V3(-0.04,-1.9,0)]),new THREE.LineBasicMaterial({color:0x8a7a9a})); g.add(s);
    const a=rnd(0,6.28), R=rnd(12,18); g.position.set(Math.cos(a)*R,rnd(3,7),Math.sin(a)*R); g.userData.base=g.position.y; g.userData.ph=rnd(0,6); env.add(g); decoBalloons.push(g); }
  { const c=cvs(256,256), x=c.getContext('2d'); for(let i=0;i<14;i++){ const px=rnd(60,196), py=rnd(90,170), r=rnd(30,70), gr=x.createRadialGradient(px,py,0,px,py,r); gr.addColorStop(0,'rgba(255,255,255,.65)'); gr.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=gr; x.fillRect(0,0,256,256); }
    const t=new THREE.CanvasTexture(c); for(let i=0;i<14;i++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,opacity:0.9})); const a=rnd(0,6.28), R=rnd(40,80); sp.position.set(Math.cos(a)*R,rnd(12,30),Math.sin(a)*R); sp.scale.setScalar(rnd(18,34)); env.add(sp); } }

  // 점수판 + 설명판
  const board=(w,h,cw,ch)=>{ const c=cvs(cw,ch), t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,toneMapped:false})); return {c,t,m}; };
  const score=board(3.2,1.2,1024,384); score.m.position.set(0,3.5,-7); arena.add(score.m);
  const legend=board(2.2,1.6,768,560); legend.m.position.set(-4.4,2.4,-5.6); legend.m.rotation.y=0.55; arena.add(legend.m);
  { const x=legend.c.getContext('2d'); x.fillStyle='rgba(255,255,255,.92)'; x.beginPath(); x.roundRect(6,6,756,548,40); x.fill(); x.strokeStyle='#ff9ec7'; x.lineWidth=10; x.stroke();
    x.fillStyle='#5b3a7a'; x.font=`400 58px ${DFONT}`; x.textAlign='center'; x.fillText('이렇게 해요',384,86);
    const rows=[['#ff7a1a','불꽃이','물로 끄면 100점'],['#a4a9b2','먼지돌이','50점'],['#ffc928','황금별','300점'],['#ffd400','찌릿이','쏘면 안 돼요! −50점']];
    rows.forEach(([c,n,s],i)=>{ const y=170+i*100; x.fillStyle=c; x.beginPath(); x.arc(70,y-12,30,0,7); x.fill(); x.fillStyle='#fff'; x.beginPath(); x.arc(60,y-16,8,0,7); x.arc(82,y-16,8,0,7); x.fill(); x.fillStyle='#222'; x.beginPath(); x.arc(61,y-15,4,0,7); x.arc(83,y-15,4,0,7); x.fill();
      x.textAlign='left'; x.fillStyle='#3a2a4a'; x.font=`700 40px ${FONT}`; x.fillText(n,120,y); x.fillStyle='#7a5a8a'; x.font=`500 32px ${FONT}`; x.fillText(s,300,y); });
    legend.t.needsUpdate=true; }

  // 캐릭터 만들기
  const MAT={
    white:new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.2}), black:new THREE.MeshStandardMaterial({color:0x1a1a22,roughness:0.3}),
    shine:new THREE.MeshBasicMaterial({color:0xffffff}), cheek:new THREE.MeshBasicMaterial({color:0xff8fb0,transparent:true,opacity:0.7}),
    spark:new THREE.MeshStandardMaterial({color:0xffd400,roughness:0.35,emissive:0x5a4400,emissiveIntensity:0.6}),
    flame:new THREE.MeshStandardMaterial({color:0xff7a1a,roughness:0.4,emissive:0xff4a00,emissiveIntensity:0.7}),
    flameTip:new THREE.MeshStandardMaterial({color:0xffd23f,roughness:0.4,emissive:0xffb000,emissiveIntensity:0.9}),
    dust:new THREE.MeshStandardMaterial({color:0xa4a9b2,roughness:1}),
    gold:new THREE.MeshStandardMaterial({color:0xffc928,roughness:0.25,metalness:0.7,emissive:0x7a5200,emissiveIntensity:0.5}),
    antenna:new THREE.MeshStandardMaterial({color:0x3a3340,roughness:0.5}), tip:new THREE.MeshBasicMaterial({color:0x9fe8ff,toneMapped:false}),
  };
  const GEO={ eye:new THREE.SphereGeometry(1,16,12), cheek:new THREE.CircleGeometry(1,16), ball:new THREE.SphereGeometry(0.25,28,20),
    flame:new THREE.LatheGeometry([[0,-0.26],[0.17,-0.21],[0.25,-0.09],[0.265,0.04],[0.22,0.16],[0.14,0.28],[0.06,0.38],[0,0.46]].map(([a,b])=>new THREE.Vector2(a,b)),28),
    tip:new THREE.ConeGeometry(0.07,0.2,12),
    dust:(()=>{ const g=new THREE.IcosahedronGeometry(0.27,4), p=g.attributes.position, v=V3(); for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); const n=0.85+0.3*Math.abs(Math.sin(v.x*41)*Math.cos(v.y*37)*Math.sin(v.z*29)); v.multiplyScalar(n); p.setXYZ(i,v.x,v.y,v.z); } g.computeVertexNormals(); return g; })(),
    star:(()=>{ const s=new THREE.Shape(); for(let i=0;i<10;i++){ const a=i/10*Math.PI*2+Math.PI/2, r=i%2?0.14:0.32; const x=Math.cos(a)*r, y=Math.sin(a)*r; i?s.lineTo(x,y):s.moveTo(x,y); } s.closePath(); const g=new THREE.ExtrudeGeometry(s,{depth:0.1,bevelEnabled:true,bevelThickness:0.04,bevelSize:0.04,bevelSegments:3}); g.translate(0,0,-0.05); return g; })(),
    antenna:new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0,0.2,0),V3(0.05,0.3,0),V3(-0.03,0.37,0),V3(0.04,0.46,0)]),16,0.016,6), tipBall:new THREE.SphereGeometry(0.045,12,8) };
  function addFace(g,y,z,s=1){ const eyes=[];
    for(const sx of [-1,1]){ const e=new THREE.Group(); e.position.set(sx*0.095*s,y,z); g.add(e);
      const w=new THREE.Mesh(GEO.eye,MAT.white); w.scale.set(0.072*s,0.085*s,0.04*s); e.add(w);
      const p=new THREE.Mesh(GEO.eye,MAT.black); p.scale.set(0.042*s,0.052*s,0.03*s); p.position.z=0.022*s; e.add(p);
      const h=new THREE.Mesh(GEO.eye,MAT.shine); h.scale.setScalar(0.014*s); h.position.set(0.014*s,0.02*s,0.05*s); e.add(h); eyes.push(e);
      const c=new THREE.Mesh(GEO.cheek,MAT.cheek); c.scale.setScalar(0.035*s); c.position.set(sx*0.165*s,y-0.075*s,z-0.025); c.rotation.y=sx*0.5; g.add(c); }
    const mouth=new THREE.Mesh(new THREE.TorusGeometry(0.03*s,0.008*s,6,12,Math.PI),MAT.black); mouth.position.set(0,y-0.085*s,z+0.005); mouth.rotation.z=Math.PI; g.add(mouth);
    return eyes; }
  function makeCritter(kind){
    const g=new THREE.Group(), body=new THREE.Group(); g.add(body); const u={kind,body,parts:[]};
    if(kind==='spark'){ body.add(new THREE.Mesh(GEO.ball,MAT.spark)); for(const s of [-1,1]){ const a=new THREE.Mesh(GEO.antenna,MAT.antenna); a.position.x=s*0.09; a.rotation.z=-s*0.35; body.add(a); const t=new THREE.Mesh(GEO.tipBall,MAT.tip); t.position.set(s*0.26,0.42,0); body.add(t); u.parts.push(t); }
      u.eyes=addFace(body,0.03,0.215); }
    else if(kind==='flame'){ body.add(new THREE.Mesh(GEO.flame,MAT.flame)); for(let i=0;i<3;i++){ const t=new THREE.Mesh(GEO.tip,MAT.flameTip); t.position.set((i-1)*0.1,0.32+(i===1?0.08:0),0); t.rotation.z=(1-i)*0.4; body.add(t); u.parts.push(t); }
      u.eyes=addFace(body,0.0,0.235); }
    else if(kind==='dust'){ u.mat=MAT.dust.clone(); body.add(new THREE.Mesh(GEO.dust,u.mat)); u.eyes=addFace(body,0.03,0.25); }
    else { body.add(new THREE.Mesh(GEO.star,MAT.gold)); u.eyes=addFace(body,0.0,0.1,0.75); }
    g.userData=u; return g; }

  // 총
  function makeBubbleGun(){ const g=new THREE.Group(), pink=new THREE.MeshStandardMaterial({color:0xff8fc0,roughness:0.35}), purple=new THREE.MeshStandardMaterial({color:0xa77bff,roughness:0.4});
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.035,0.12,6,14),pink); body.rotation.x=Math.PI/2; body.position.set(0,0.02,-0.06); g.add(body);
    const handle=new THREE.Mesh(new THREE.CapsuleGeometry(0.022,0.06,4,10),purple); handle.position.set(0,-0.03,0.0); handle.rotation.x=-0.3; g.add(handle);
    const tank=new THREE.Mesh(new THREE.SphereGeometry(0.035,16,12),new THREE.MeshStandardMaterial({color:0x9fe0ff,roughness:0.1,transparent:true,opacity:0.75})); tank.position.set(0,0.065,-0.04); g.add(tank);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.045,0.008,8,24),purple); ring.position.set(0,0.02,-0.15); g.add(ring);
    const film=new THREE.Mesh(new THREE.CircleGeometry(0.044,24),bubbleMat); film.position.copy(ring.position); g.add(film);
    g.userData.muzzle=V3(0,0.02,-0.16); return g; }
  function makeWaterGun(){ const g=new THREE.Group(), blue=new THREE.MeshStandardMaterial({color:0x3fa4ff,roughness:0.35}), orange=new THREE.MeshStandardMaterial({color:0xffa23a,roughness:0.35});
    const body=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.06,0.2),blue); body.position.set(0,0.02,-0.07); g.add(body);
    const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.014,0.018,0.1,12),orange); barrel.rotation.x=Math.PI/2; barrel.position.set(0,0.025,-0.2); g.add(barrel);
    const tank=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,0.11,16),new THREE.MeshStandardMaterial({color:0x7fd8ff,roughness:0.1,transparent:true,opacity:0.8})); tank.rotation.x=Math.PI/2; tank.position.set(0,0.085,-0.06); g.add(tank);
    const handle=new THREE.Mesh(new THREE.BoxGeometry(0.035,0.09,0.04),orange); handle.position.set(0,-0.035,0.0); handle.rotation.x=-0.3; g.add(handle);
    g.userData.muzzle=V3(0,0.025,-0.255); return g; }
  const bubbleMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uT:{value:0}},
    vertexShader:'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader:'uniform float uT; varying vec3 vN; varying vec3 vV; void main(){ float f=1.-abs(dot(vN,vV)); vec3 rb=.5+.5*cos(6.2831*(f*1.3+uT*.15+vec3(0.,.33,.67))); float a=.07+pow(f,2.2)*.75; gl_FragColor=vec4(mix(vec3(1.),rb,.55)*(.75+f*.6),a); }'});
  const guns={water:makeWaterGun(),water2:makeWaterGun()}; scene.add(guns.water,guns.water2);   // 양손 모두 같은 물총

  // 비눗방울·물방울·조각 효과
  const BUB=[]; const bubGeo=new THREE.SphereGeometry(1,20,14);
  for(let i=0;i<40;i++){ const m=new THREE.Mesh(bubGeo,bubbleMat); m.visible=false; scene.add(m); BUB.push({m,on:false,v:V3(),t:0,r:0.09}); }
  const DROP_N=500, drops=new THREE.InstancedMesh(new THREE.SphereGeometry(0.028,8,6),new THREE.MeshStandardMaterial({color:0x5cc8ff,emissive:0x0a4a80,emissiveIntensity:0.6,roughness:0.1,transparent:true,opacity:0.85}),DROP_N);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); drops.frustumCulled=false; scene.add(drops); const DROP=[]; for(let i=0;i<DROP_N;i++) DROP.push({on:false,p:V3(),v:V3(),t:0});
  const PART_N=500, parts=new THREE.InstancedMesh(new THREE.SphereGeometry(0.03,6,5),new THREE.MeshBasicMaterial({toneMapped:false}),PART_N);
  parts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parts.frustumCulled=false; parts.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(PART_N*3),3); scene.add(parts);
  const PART=[]; for(let i=0;i<PART_N;i++) PART.push({on:false,p:V3(),v:V3(),t:0,life:1,s:1,g:0});
  const shells=[]; for(let i=0;i<12;i++){ const m=new THREE.Mesh(bubGeo,bubbleMat); m.visible=false; scene.add(m); shells.push(m); }

  // 시작 전 설명판 (VR에서 체험자 앞에 뜬다)
  const how=board(1.7,1.12,1024,676); how.m.position.set(0,1.45,-1.9); how.m.material.depthTest=false; how.m.renderOrder=30; arena.add(how.m);   // 설명판은 늘 맨 앞에
  { const x=how.c.getContext('2d'); x.fillStyle='rgba(255,255,255,.96)'; x.beginPath(); x.roundRect(6,6,1012,664,48); x.fill(); x.strokeStyle='#3fa4ff'; x.lineWidth=12; x.stroke();
    x.textAlign='center'; x.fillStyle='#ff6fa8'; x.font=`400 40px ${DFONT}`; x.fillText('보너스 게임 · 30초',512,70);
    x.fillStyle='#5b3a7a'; x.font=`400 76px ${DFONT}`; x.fillText('물총 대작전',512,150);
    x.textAlign='left'; x.fillStyle='#3a2a4a'; x.font=`700 38px ${FONT}`; x.fillText('양손 모두 물총이에요. 검지 버튼을 당기면 물이 나가요',64,222);
    const rows=[['#ff7a1a','불꽃이(불씨)','물로 끄면 +100점','#e8322e'],['#a4a9b2','먼지돌이','+50점','#e8322e'],['#ffc928','황금별','+300점','#e8322e'],['#ffd400','찌릿이(전기)','쏘면 안 돼요! −50점','#3f7bff']];
    rows.forEach(([c,n,t,tc],i)=>{ const y=300+i*76; x.fillStyle=c; x.beginPath(); x.arc(96,y-12,30,0,7); x.fill(); x.fillStyle='#fff'; x.beginPath(); x.arc(86,y-16,8,0,7); x.arc(108,y-16,8,0,7); x.fill(); x.fillStyle='#222'; x.beginPath(); x.arc(87,y-15,4,0,7); x.arc(109,y-15,4,0,7); x.fill();
      x.fillStyle='#3a2a4a'; x.font=`700 40px ${FONT}`; x.fillText(n,150,y); x.fillStyle=tc; x.font=`800 40px ${FONT}`; x.fillText(t,470,y); });
    x.textAlign='center'; x.fillStyle='#fff'; x.beginPath(); x.roundRect(232,586,560,66,33); x.fillStyle='#3fa4ff'; x.fill(); x.fillStyle='#fff'; x.font=`800 38px ${FONT}`; x.fillText('검지 버튼을 당기면 시작!',512,632);
    how.t.needsUpdate=true; }
  return {scene,camera,rig,arena,env,decoBalloons,score,how,makeCritter,guns,bubbleMat,BUB,drops,DROP,parts,PART,shells};
}

/* ---------- 실행 ---------- */
// renderer: 같이 쓰는 WebGLRenderer. onExit({score}): 끝나고 돌아갈 때. again: 끝 화면에 "다시 하기"도. ar: MR(내 공간) 세션이면 true
export async function runShoot({renderer,onExit,again=false,ar=false}){
  if(!W) W=build(renderer);
  const w=W, vrNow=()=>renderer.xr.isPresenting;
  const saved={tm:renderer.toneMapping,te:renderer.toneMappingExposure,sh:renderer.shadowMap.enabled,ca:renderer.getClearAlpha()};
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.0; renderer.shadowMap.enabled=false;
  w.env.visible=!ar; if(ar) renderer.setClearAlpha(0);
  const size=()=>{ const s=renderer.getSize(new THREE.Vector2()); w.camera.aspect=s.x/s.y; w.camera.updateProjectionMatrix(); }; size(); addEventListener('resize',size);
  document.body.classList.add('shoot-on');
  const css=document.createElement('style'); css.textContent=`
    body.shoot-on > *:not(#stage):not(.shoot-ui):not(script):not(style){display:none!important}
    body.shoot-on #stage canvas{cursor:none}
    .shoot-ui{position:fixed;font-family:${FONT};z-index:50;color:#3a2a4a}
    .shoot-quit{bottom:calc(env(safe-area-inset-bottom,0px) + 16px);right:max(16px,env(safe-area-inset-right,0px));border:0;border-radius:999px;padding:12px 22px;font:800 17px ${FONT};background:#d8342a;color:#fff;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.25)}
    .shoot-quit:focus-visible{outline:3px solid #2f8fe0;outline-offset:3px}
    .shoot-top{top:calc(env(safe-area-inset-top,0px) + 12px);right:max(16px,env(safe-area-inset-right,0px));background:rgba(255,255,255,.88);border-radius:14px;padding:8px 14px;font:700 18px ${FONT};font-variant-numeric:tabular-nums}
    .shoot-help{top:calc(env(safe-area-inset-top,0px) + 12px);left:max(16px,env(safe-area-inset-left,0px));background:rgba(255,255,255,.8);border-radius:12px;padding:8px 12px;font:500 14px ${FONT};max-width:calc(100% - 200px)}
    .shoot-cross{width:34px;height:34px;margin:-17px 0 0 -17px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 2px rgba(90,40,120,.6);pointer-events:none;left:50%;top:50%}
    .shoot-cross::after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#fff}
    .shoot-tools{bottom:calc(env(safe-area-inset-bottom,0px) + 16px);left:50%;transform:translateX(-50%);display:flex;gap:10px}
    .shoot-tools button{font:700 16px ${FONT};border:0;border-radius:999px;padding:12px 18px;background:rgba(255,255,255,.85);color:#3a2a4a;cursor:pointer;touch-action:none}
    .shoot-tools button.on{background:#ff8fc0;color:#fff}
    .shoot-tools button[data-t="water"].on{background:#3fa4ff}
    .shoot-end{inset:0;display:grid;place-items:center;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));background:rgba(60,30,90,.35)}
    .shoot-end .card{background:#fff;border-radius:26px;padding:28px;max-width:460px;width:100%;box-sizing:border-box;display:grid;gap:12px;box-shadow:0 20px 60px rgba(60,30,90,.3)}
    .shoot-end .k{font:400 18px ${DFONT};color:#ff6fa8;letter-spacing:.06em}
    .shoot-end h2{margin:0;font:400 46px/1.1 ${DFONT};color:#5b3a7a}
    .shoot-end p{margin:0;line-height:1.6;color:#6a5a7a;font-variant-numeric:tabular-nums}
    .shoot-end .row{display:flex;flex-wrap:wrap;gap:10px}
    .shoot-end button{font:700 17px ${FONT};border:0;border-radius:999px;padding:13px 22px;cursor:pointer;background:#ff8fc0;color:#fff}
    .shoot-end button.g{background:#efe6f7;color:#5b3a7a}
    .shoot-end .how{display:grid;gap:6px;margin:0;padding:0;list-style:none;color:#3a2a4a;line-height:1.5}
    .shoot-end .how b{color:#e8322e}
    .shoot-end button:focus-visible,.shoot-tools button:focus-visible{outline:3px solid #a77bff;outline-offset:3px}`;
  document.head.appendChild(css);
  const mk=(cls,html='',tag='div')=>{ const d=document.createElement(tag); d.className='shoot-ui '+cls; d.innerHTML=html; document.body.appendChild(d); return d; };
  // 나가기: 화면에는 오른쪽 아래 빨간 버튼 · VR에서는 왼손에 붙은 빨간 표시 (B·Y 버튼 2초 꾹 누르면 차오르며 나가요)
  const quitEl=mk('shoot-quit','나가기','button'); quitEl.type='button'; quitEl.addEventListener('click',e=>{ e.stopPropagation(); exit(); });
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
  const topEl=mk('shoot-top'), helpEl=mk('shoot-help','마우스를 누르고 있으면 양손 물총을 쏴요 · 불꽃이는 끄고, 찌릿이(전기)는 쏘지 마요!'), cross=mk('shoot-cross');
  const toolsEl=mk('shoot-tools','<button type="button" data-t="bubble" class="on">비눗방울</button><button type="button" data-t="water">물총</button>');
  const desktop=!vrNow(); for(const el of [helpEl,cross]) el.hidden=!desktop; toolsEl.hidden=true;   // 총이 한 종류라 고르기 단추는 숨김
  let endEl=null;

  // 소리
  let ac=null, master=null, noiseBuf=null, waterLoop=null, music=null;
  try{ ac=new (window.AudioContext||window.webkitAudioContext)(); master=ac.createGain(); master.gain.value=0.8; master.connect(ac.destination);
    noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate); const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
    { const s=ac.createBufferSource(); s.buffer=noiseBuf; s.loop=true; const f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=3200; f.Q.value=0.8; const g=ac.createGain(); g.gain.value=0; s.connect(f).connect(g).connect(master); s.start(); waterLoop=g; }
  }catch(e){ ac=null; }
  const tone=(f0,f1,d,peak=0.12,type='sine',at=0)=>{ if(!ac) return; const t=ac.currentTime+at, o=ac.createOscillator(), g=ac.createGain(); o.type=type; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+d); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+d); o.connect(g).connect(master); o.start(t); o.stop(t+d+0.02); };
  const noise=(type,freq,d,peak)=>{ if(!ac) return; const t=ac.currentTime, s=ac.createBufferSource(); s.buffer=noiseBuf; const f=ac.createBiquadFilter(); f.type=type; f.frequency.value=freq; const g=ac.createGain(); g.gain.setValueAtTime(peak,t); g.gain.exponentialRampToValueAtTime(0.0001,t+d); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t+d+0.02); };
  const SFX={ bloop:()=>tone(420,900,0.09,0.06), pop:()=>{ tone(1400,500,0.08,0.14,'triangle'); noise('highpass',3000,0.06,0.15); },
    sizzle:()=>noise('highpass',2500,0.6,0.25), zap:()=>{ tone(90,70,0.35,0.18,'square'); noise('bandpass',1800,0.3,0.3); }, pfft:()=>tone(600,300,0.12,0.08,'triangle'),
    score:()=>{ tone(880,880,0.12,0.1,'triangle'); tone(1320,1320,0.18,0.1,'triangle',0.08); }, gold:()=>{ [988,1319,1568,1976].forEach((f,i)=>tone(f,f,0.2,0.1,'triangle',i*0.07)); },
    tick:()=>tone(1000,1000,0.06,0.08,'square'), go:()=>tone(1500,1500,0.35,0.12,'square') };
  // 신나는 배경 음악 (8비트 느낌, 반복)
  if(ac){ const mel=[0,4,7,12,9,7,4,7, 5,9,12,9,7,4,2,4], bass=[0,0,5,5,7,7,5,5], root=523.25; let step=0, next=ac.currentTime+0.1; const bpm=0.14;
    music=setInterval(()=>{ while(next<ac.currentTime+0.25){ const n=mel[step%16]; if(step%2===0||n!==mel[(step-1+16)%16]) { const f=root*Math.pow(2,n/12); const o=ac.createOscillator(), g=ac.createGain(); o.type='square'; o.frequency.value=f; g.gain.setValueAtTime(0.0001,next); g.gain.exponentialRampToValueAtTime(0.025,next+0.01); g.gain.exponentialRampToValueAtTime(0.0001,next+bpm*0.9); o.connect(g).connect(master); o.start(next); o.stop(next+bpm); }
        if(step%2===0){ const b=root/4*Math.pow(2,bass[(step/2|0)%8]/12), o=ac.createOscillator(), g=ac.createGain(); o.type='triangle'; o.frequency.value=b; g.gain.setValueAtTime(0.0001,next); g.gain.exponentialRampToValueAtTime(0.07,next+0.01); g.gain.exponentialRampToValueAtTime(0.0001,next+bpm*1.8); o.connect(g).connect(master); o.start(next); o.stop(next+bpm*2); }
        step++; next+=bpm; } },60); }

  // 점수판
  function drawBoard(text,sub,big=false){ const x=w.score.c.getContext('2d'); x.clearRect(0,0,1024,384);
    x.fillStyle='rgba(255,255,255,.92)'; x.beginPath(); x.roundRect(8,8,1008,368,60); x.fill(); x.strokeStyle='#a77bff'; x.lineWidth=12; x.stroke();
    x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#5b3a7a'; x.font=`400 ${big?150:120}px ${DFONT}`; x.fillText(text,512,big?170:150);
    x.font=`700 52px ${FONT}`; x.fillStyle='#ff6fa8'; x.fillText(sub,512,big?310:290); w.score.t.needsUpdate=true; }
  // 점수 글자 (맞힌 자리에서 떠오름)
  const pops=[];
  function popText(p,str,color){ const m=cvs(8,8).getContext('2d'); m.font=`400 84px ${DFONT}`; const cw=Math.max(256,Math.ceil(m.measureText(str).width)+40), c=cvs(cw,128), x=c.getContext('2d'); x.font=`400 84px ${DFONT}`; x.textAlign='center'; x.textBaseline='middle'; x.lineWidth=12; x.strokeStyle='#fff'; x.strokeText(str,cw/2,64); x.fillStyle=color; x.fillText(str,cw/2,64);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,toneMapped:false})); s.renderOrder=10; s.position.copy(p); s.scale.set(0.3*cw/128,0.3,1); w.scene.add(s); pops.push({s,t:0}); }   // 글자 길이에 맞춰 넓게
  function burst(p,color,n=18,spd=2.2,grav=-3,life=0.7,size=1){ const c=new THREE.Color(color); for(let k=0;k<n;k++){ const q=w.PART.find(a=>!a.on); if(!q) return; q.on=true; q.p.copy(p); q.v.set(rnd(-1,1),rnd(-0.6,1.2),rnd(-1,1)).normalize().multiplyScalar(spd*rnd(0.4,1)); q.t=0; q.life=life*rnd(0.7,1.2); q.g=grav; q.s=size*rnd(0.6,1.4); w.parts.setColorAt(w.PART.indexOf(q),c); } w.parts.instanceColor.needsUpdate=true; }

  // 입력
  const hands={ right:{gun:'water',fire:false,gripPrev:false,src:null,rayO:V3(),rayD:V3(0,0,-1)}, left:{gun:'water2',fire:false,gripPrev:false,src:null,rayO:V3(),rayD:V3(0,0,-1)} };
  let mouse={x:0,y:0,btn:-1}, tool='bubble', touchFire=false;
  const kd=e=>{ if(e.code==='Escape') return exit(); if(state==='howto'&&(e.code==='Enter'||e.code==='Space')){ e.preventDefault(); beginGame(); return; } if(e.code==='Digit1') setTool('bubble'); else if(e.code==='Digit2') setTool('water'); };
  const setTool=t=>{ tool=t; toolsEl.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.t===t)); };
  const pm=e=>{ const r=renderer.domElement.getBoundingClientRect(); mouse.x=(e.clientX-r.left)/r.width*2-1; mouse.y=-((e.clientY-r.top)/r.height*2-1); cross.style.left=e.clientX+'px'; cross.style.top=e.clientY+'px'; };
  const pd=e=>{ if(state==='howto') return; if(e.target.closest&&(e.target.closest('.shoot-tools')||e.target.closest('.shoot-end')||e.target.closest('.shoot-quit'))) return; pm(e); if(e.pointerType==='mouse') mouse.btn=e.button; else { mouse.btn=tool==='water'?2:0; touchFire=true; } };
  const pu=()=>{ mouse.btn=-1; touchFire=false; };
  const cm=e=>e.preventDefault();
  addEventListener('keydown',kd); addEventListener('pointermove',pm); addEventListener('pointerdown',pd); addEventListener('pointerup',pu); addEventListener('pointercancel',pu); addEventListener('contextmenu',cm);
  toolsEl.addEventListener('click',e=>{ const b=e.target.closest('button'); if(b) setTool(b.dataset.t); });
  function haptic(src,p,ms){ try{ src?.gamepad?.hapticActuators?.[0]?.pulse?.(p,ms); }catch(e){} }

  // 상태
  let state='howto', howT=performance.now(), T0=performance.now()/1000, score=0, combo=0, hitsOk=0, oops=0, spawnT=0, capI=0, calib=!vrNow(), exiting=false, endT=0, trigPrev=false, lastCount=4;
  const now=()=>performance.now()/1000-T0;
  const crit=[]; const camPos=V3(), tmp=V3(), tmp2=V3(), m4=new THREE.Matrix4(), dummy=new THREE.Object3D();
  // 지난 판 정리
  for(const b of w.BUB){ b.on=false; b.m.visible=false; } for(const d of w.DROP) d.on=false; for(const p of w.PART) p.on=false; for(const s of w.shells) s.visible=false;
  w.arena.position.set(0,0,0); w.arena.rotation.set(0,0,0); w.camera.position.set(0,1.5,0); w.camera.rotation.set(0,0,0);
  const local=(x,y,z)=>w.arena.localToWorld(V3(x,y,z));
  function spawn(kind,ang=null,dist=null){ const g=w.makeCritter(kind); const a=ang??rnd(-1.05,1.05)*(vrNow()?1:0.78), d=dist??rnd(5.5,8);
    const start=local(Math.sin(a)*(d+3),rnd(0.6,3.2),-Math.cos(a)*(d+3)); g.position.copy(start); g.scale.setScalar(0.01); w.scene.add(g);
    const c={g,kind,r:KIND[kind].r,state:'fly',vel:V3(),tgt:V3(),tt:0,life:kind==='gold'?6:kind==='spark'?rnd(4,6):rnd(7,10),age:0,hp:kind==='flame'?5:kind==='dust'?4:1,zapT:0,ph:rnd(0,6),shell:null,blink:rnd(1,4)};
    pickTarget(c); crit.push(c); return c; }
  function pickTarget(c){ const a=rnd(-1.05,1.05)*(vrNow()?1:0.75), d=rnd(3.2,7.5); c.tgt.copy(local(Math.sin(a)*d,rnd(0.7,2.8),-Math.cos(a)*d)); c.tt=rnd(1.2,2.6); }
  function addScore(n,p,color){ score=Math.max(0,score+n); popText(p,(n>0?'+':'')+n,color); }
  function finishCritter(c,how){ // how: trap/out/wash/gold/escape
    if(c.shell){ c.shell.visible=false; c.shell=null; }
    c.state='gone'; w.scene.remove(c.g); }

  function shootBubble(o,d){ const b=w.BUB.find(x=>!x.on)||w.BUB[0]; b.on=true; b.t=0; b.r=rnd(0.08,0.11); b.m.position.copy(o); b.m.scale.setScalar(0.02); b.m.visible=true; b.v.copy(d).multiplyScalar(rnd(8.5,9.5)).add(tmp.set(rnd(-0.3,0.3),rnd(-0.1,0.3),rnd(-0.3,0.3))); SFX.bloop(); }
  function shootDrop(o,d){ const q=w.DROP.find(x=>!x.on); if(!q) return; q.on=true; q.t=0; q.p.copy(o); q.v.copy(d).multiplyScalar(16).add(tmp.set(rnd(-0.2,0.2),rnd(-0.2,0.2),rnd(-0.2,0.2))); }

  function hitByBubble(c,p){
    if(c.kind==='flame'){ SFX.pfft(); burst(p,0xffffff,8,1.2,0,0.4,0.8); popText(c.g.position.clone().add(tmp.set(0,0.45,0)),'앗 뜨거!','#ff7a1a'); combo=0; return; }   // 불꽃이는 비눗방울이 터진다
    c.state='trapped'; c.trapT=0; const sh=w.shells.find(s=>!s.visible); if(sh){ sh.visible=true; sh.scale.setScalar(c.r*1.25); sh.position.copy(c.g.position); c.shell=sh; } SFX.bloop(); }
  function hitByWater(c,p){
    if(c.kind==='spark'){ if(c.zapT<=0){ c.zapT=1.0; oops++; combo=0; SFX.zap(); burst(c.g.position,0x9fe8ff,26,3,0,0.45,1.2); burst(c.g.position,0xffe14a,14,2.5,0,0.4,1); addScore(-50,c.g.position.clone().add(tmp.set(0,0.5,0)),'#3f7bff'); popText(c.g.position.clone().add(tmp.set(0,0.85,0)),'전기에 물 금지!','#3f7bff'); haptic(hands.left.src,1,250); haptic(hands.right.src,1,250); } return; }
    burst(p,0x9fdcff,4,1.2,-4,0.35,0.7); c.hp-=1; c.wet=0.25;
    if(c.hp<=0){ c.state='out'; c.outT=0;
      if(c.kind==='flame'){ SFX.sizzle(); burst(c.g.position,0xdfe3e8,24,1.2,1.5,1.1,1.6); give(c,100); }
      else if(c.kind==='dust'){ SFX.score(); c.g.userData.mat.color.setHex(0xf6fbff); burst(c.g.position,0xffffff,16,1.6,0,0.6,0.9); give(c,50); }
      else if(c.kind==='gold'){ SFX.gold(); burst(c.g.position,0xffd54a,40,3,-2,0.9,1.2); give(c,300); } } }
  function give(c,base){ combo++; hitsOk++; const bonus=combo>=3?Math.min(combo-2,5)*10:0; addScore(base+bonus,c.g.position.clone().add(tmp.set(0,0.5,0)),c.kind==='gold'?'#e0a100':'#ff4f9a'); if(combo>=3) popText(c.g.position.clone().add(tmp.set(0,0.85,0)),`${combo}연속!`,'#a77bff'); haptic(hands.right.src,0.4,60); haptic(hands.left.src,0.4,60); }

  function finish(){ state='end'; endT=now(); if(waterLoop) waterLoop.gain.setTargetAtTime(0,ac.currentTime,0.05);
    const rank=score>=1900?'물총 마스터!':score>=1100?'물총 명사수!':score>=500?'꼬마 소방관!':'다음엔 더 잘할 수 있어요!';
    drawBoard(`${score}점`,rank,true); SFX.gold();
    for(const c of crit) if(c.state==='fly'){ c.state='escape'; }
    if(!vrNow()){ cross.hidden=true; toolsEl.hidden=true; helpEl.hidden=true;
      endEl=mk('shoot-end',`<div class="card"><div class="k">물총 대작전 끝</div><h2>${score}점</h2><p>${rank}<br>맞힌 캐릭터 ${hitsOk}마리 · 찌릿이에게 물 뿌린 횟수 ${oops}번</p><div class="row">${again?'<button type="button" class="g" data-a="again">다시 하기</button>':''}<button type="button" data-a="exit">${again?'처음으로':'돌아가기'}</button></div></div>`);
      endEl.addEventListener('click',e=>{ const a=e.target.closest('button')?.dataset.a; if(a==='exit') exit(); else if(a==='again') restart(); }); }
    else drawBoard(`${score}점`,rank+' · 트리거: 돌아가기',true); }
  function cleanup(){ removeEventListener('keydown',kd); removeEventListener('pointermove',pm); removeEventListener('pointerdown',pd); removeEventListener('pointerup',pu); removeEventListener('pointercancel',pu); removeEventListener('contextmenu',cm); removeEventListener('resize',size);
    for(const el of [topEl,helpEl,cross,toolsEl,endEl,css,quitEl,howEl]) el?.remove(); w.scene.remove(quitTag); qt.dispose(); quitTag.material.dispose(); quitTag.geometry.dispose(); document.body.classList.remove('shoot-on');
    if(music) clearInterval(music); if(ac){ try{ ac.close(); }catch(e){} }
    for(const c of crit) if(c.state!=='gone') finishCritter(c); for(const p of pops){ w.scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); }
    renderer.setAnimationLoop(null); renderer.toneMapping=saved.tm; renderer.toneMappingExposure=saved.te; renderer.shadowMap.enabled=saved.sh; renderer.setClearAlpha(saved.ca); }
  function exit(){ if(exiting) return; exiting=true; const res={score,hits:hitsOk,oops}; cleanup(); onExit&&onExit(res); }
  function restart(){ cleanup(); runShoot({renderer,onExit,again,ar}); }

  drawBoard('준비!','불꽃이는 끄고, 찌릿이는 쏘지 마요!');
  // 시작 전 설명창: 화면은 카드와 시작 단추, VR은 앞에 뜬 설명판(검지 버튼으로 시작)
  let howEl=null;
  if(!vrNow()){ cross.hidden=true; helpEl.hidden=true;
    howEl=mk('shoot-end',`<div class="card"><div class="k">보너스 게임 · 30초</div><h2>물총 대작전</h2><p>양손 모두 물총이에요. 마우스를 누르고 있으면 물이 나가요.</p><ul class="how"><li>불꽃이(불씨)를 끄면 <b>+100점</b></li><li>먼지돌이 <b>+50점</b> · 황금별 <b>+300점</b></li><li>찌릿이(전기)에는 물을 쏘면 안 돼요! <b>−50점</b></li></ul><div class="row"><button type="button" data-a="go">시작!</button></div></div>`);
    howEl.addEventListener('click',e=>{ if(e.target.closest('button')?.dataset.a==='go') beginGame(); }); setTimeout(()=>howEl?.querySelector('button')?.focus(),50); }
  function beginGame(){ if(state!=='howto') return; state='intro'; T0=performance.now()/1000; lastCount=4; howEl?.remove(); howEl=null; w.how.m.visible=false;
    if(!vrNow()){ cross.hidden=false; helpEl.hidden=false; } SFX.tick(); }
  const ray=new THREE.Raycaster(), _q=new THREE.Quaternion();
  const clock=new THREE.Clock(); let frame=0, autoFire=null;
  let quitHold=0;   // B·Y 버튼을 2초 누르고 있으면 나가기
  renderer.setAnimationLoop(()=>{
    if(state==='howto') T0=performance.now()/1000;   // 설명을 읽는 동안은 시간이 가지 않는다
    w.how.m.visible=state==='howto'&&vrNow();
    const dt=Math.min(clock.getDelta(),0.05), vr=vrNow(), t=now(); frame++;
    { let b=false; if(vr) for(const src of renderer.xr.getSession().inputSources) if(src.gamepad?.buttons?.[5]?.pressed) b=true;
      quitHold=b?(quitHold||performance.now()):0; if(b&&frame%12===0) for(const s of renderer.xr.getSession().inputSources) haptic(s,0.25,40);
      if(quitHold&&performance.now()-quitHold>=2000) exit();
      drawQuit(quitHold?Math.min(1,(performance.now()-quitHold)/2000):0); placeQuit(); }
    // VR: 처음 한 번, 체험자가 보는 쪽으로 무대를 돌려 놓는다
    if(vr&&!calib){ const fr=renderer.xr.getFrame(), ref=renderer.xr.getReferenceSpace(), vp=fr&&ref&&fr.getViewerPose(ref);
      if(vp){ const p=vp.transform.position, o=vp.transform.orientation; _q.set(o.x,o.y,o.z,o.w); const f=V3(0,0,-1).applyQuaternion(_q); w.arena.position.set(p.x,0,p.z); w.arena.rotation.y=Math.atan2(-f.x,-f.z); calib=true;
        for(const c of crit) pickTarget(c); } }
    w.camera.getWorldPosition(camPos);
    // 손 · 총
    if(vr){ const ses=renderer.xr.getSession(), fr=renderer.xr.getFrame(), ref=renderer.xr.getReferenceSpace(); let any=false;
      for(const src of ses.inputSources){ const h=hands[src.handedness]; if(!h||!src.gamepad||!fr) continue; h.src=src; any=true;
        const gp=src.gamepad;   // 양손 모두 물총이라 바꿔 들기는 없다
        h.fire=!!gp.buttons[0]?.pressed;
        const gpz=fr.getPose(src.gripSpace||src.targetRaySpace,ref), rp=fr.getPose(src.targetRaySpace,ref); const gun=w.guns[h.gun];
        if(gpz){ const P=gpz.transform.position, O=gpz.transform.orientation; gun.position.set(P.x,P.y,P.z); gun.quaternion.set(O.x,O.y,O.z,O.w); gun.visible=true; }
        if(rp){ const P=rp.transform.position, O=rp.transform.orientation; h.rayO.set(P.x,P.y,P.z); h.rayD.set(0,0,-1).applyQuaternion(_q.set(O.x,O.y,O.z,O.w)); } }
      if(!any){ w.guns.water.visible=w.guns.water2.visible=false; }
      if(state==='end'){ const trig=hands.right.fire||hands.left.fire; if(t-endT>1.5&&trig&&!trigPrev) exit(); trigPrev=trig; }
      if(state==='howto'){ const trig=hands.right.fire||hands.left.fire; if(performance.now()-howT>1000&&trig&&!trigPrev) beginGame(); trigPrev=trig; } }
    else { // 화면: 마우스로 겨누고 둘러보기
      w.camera.rotation.set(mouse.y*0.18,-mouse.x*0.42,0,'YXZ'); w.camera.updateMatrixWorld();
      ray.setFromCamera({x:mouse.x,y:mouse.y},w.camera); const aim=ray.ray.at(8,V3());
      for(const [k,side] of [['water',1],['water2',-1]]){ const gun=w.guns[k]; gun.visible=true; gun.position.copy(V3(side*0.2,-0.2,-0.5).applyMatrix4(w.camera.matrixWorld)); gun.lookAt(aim); gun.rotateY(Math.PI); }
      const fireAll=mouse.btn>=0&&state!=='howto';   // 아무 버튼이나 누르면 양손 물총이 함께 나간다
      hands.right.gun='water'; hands.left.gun='water2'; hands.right.fire=fireAll; hands.left.fire=fireAll;
      for(const h of [hands.right,hands.left]){ const gun=w.guns[h.gun]; h.rayO.copy(gun.userData.muzzle).applyMatrix4(gun.matrixWorld); h.rayD.copy(aim).sub(h.rayO).normalize(); } }
    // 쏘기
    let watering=false;
    if(state==='intro'||state==='play') for(const h of [hands.right,hands.left]){ if(!h.fire) continue; const gun=w.guns[h.gun]; gun.updateMatrixWorld(); const o=V3().copy(gun.userData.muzzle).applyMatrix4(gun.matrixWorld);
      if(h.gun==='bubble'){ h.cool=(h.cool||0)-dt; if(h.cool<=0){ h.cool=0.15; shootBubble(o,h.rayD); if(frame%2===0) haptic(h.src,0.15,20); } }
      else { watering=true; h.acc=(h.acc||0)+dt*40; while(h.acc>=1){ h.acc--; shootDrop(o,h.rayD); } if(frame%6===0) haptic(h.src,0.1,30); } }
    if(waterLoop) waterLoop.gain.setTargetAtTime(watering?0.08:0,ac.currentTime,0.04);
    // 비눗방울
    w.bubbleMat.uniforms.uT.value=t;
    for(const b of w.BUB){ if(!b.on) continue; b.t+=dt; b.v.multiplyScalar(1-0.3*dt); b.v.y+=0.2*dt; b.m.position.addScaledVector(b.v,dt);
      const s=b.r*Math.min(1,b.t*6)*(1+Math.sin(b.t*14)*0.05); b.m.scale.set(s,s*(1+Math.sin(b.t*9)*0.06),s);
      if(b.t>3.2||b.m.position.y<0.05){ b.on=false; b.m.visible=false; burst(b.m.position,0xffffff,5,0.8,0,0.25,0.5); continue; }
      for(const c of crit){ if(c.state!=='fly') continue; if(b.m.position.distanceTo(c.g.position)<c.r+b.r){ b.on=false; b.m.visible=false;
          if(c.kind==='gold'){ c.state='out'; c.outT=0; SFX.gold(); burst(c.g.position,0xffd54a,40,3,-2,0.9,1.2); give(c,300); } else hitByBubble(c,b.m.position); break; } } }
    // 물방울
    let di=0;
    for(const q of w.DROP){ if(q.on){ q.t+=dt; q.v.y-=4*dt; q.p.addScaledVector(q.v,dt);
        if(q.t>1.6||q.p.y<0.02){ if(q.p.y<0.05&&Math.random()<0.3) burst(q.p,0x9fdcff,2,0.8,-5,0.25,0.6); q.on=false; }
        else for(const c of crit){ if(c.state!=='fly') continue; if(q.p.distanceTo(c.g.position)<c.r+0.05){ q.on=false; hitByWater(c,q.p); break; } } }
      dummy.position.copy(q.p); dummy.scale.setScalar(q.on?1:0); dummy.updateMatrix(); w.drops.setMatrixAt(di++,dummy.matrix); }
    w.drops.instanceMatrix.needsUpdate=true;
    // 조각 효과
    let pi=0; for(const p of w.PART){ if(p.on){ p.t+=dt; p.v.y+=p.g*dt; p.v.multiplyScalar(1-1.5*dt); p.p.addScaledVector(p.v,dt); if(p.t>p.life) p.on=false; }
      dummy.position.copy(p.p); dummy.scale.setScalar(p.on?p.s*(1-p.t/p.life):0); dummy.updateMatrix(); w.parts.setMatrixAt(pi++,dummy.matrix); }
    w.parts.instanceMatrix.needsUpdate=true;
    // 캐릭터
    const playT=t-INTRO;
    if(state==='intro'){ const n=Math.ceil(INTRO-t); if(n!==lastCount&&n>0){ lastCount=n; drawBoard(String(n),'불꽃이는 끄고, 찌릿이는 쏘지 마요!',true); SFX.tick(); }
      if(t>0.4&&crit.length===0){ spawn('spark',-0.35,5); spawn('flame',0.35,5); }
      if(t>=INTRO){ state='play'; SFX.go(); } }
    if(state==='play'){
      const k=clamp(playT/SHOOT_DUR,0,1), interval=lerp(1.5,0.6,k), maxAlive=Math.round(lerp(5,10,k)), alive=crit.filter(c=>c.state==='fly').length;
      spawnT-=dt; if(spawnT<=0&&alive<maxAlive){ spawnT=interval*rnd(0.7,1.3); const r=Math.random(), hasGold=crit.some(c=>c.kind==='gold'&&c.state==='fly');
        spawn(playT>6&&!hasGold&&r<0.09?'gold':r<0.35?'spark':r<0.82?'flame':'dust'); }
      if(frame%3===0) drawBoard(`${score}점`,`남은 시간 ${Math.max(0,Math.ceil(SHOOT_DUR-playT))}초`);
      if(playT>=SHOOT_DUR) finish(); }
    for(const c of crit){ if(c.state==='gone') continue; const g=c.g, u=g.userData; c.age+=dt;
      g.scale.setScalar(Math.min(CS,g.scale.x+dt*4));
      if(c.state==='fly'){ c.tt-=dt; if(c.tt<=0||g.position.distanceTo(c.tgt)<0.4) pickTarget(c);
        const sp=c.kind==='gold'?2.6:c.kind==='dust'?1.1:1.5+Math.min(1,playT/30);
        tmp.copy(c.tgt).sub(g.position); const dist=tmp.length(); if(dist>0.01) tmp.multiplyScalar(Math.min(sp,dist*2)/dist);
        c.vel.lerp(tmp,Math.min(1,dt*1.8)); g.position.addScaledVector(c.vel,dt); g.position.y+=Math.sin(t*3+c.ph)*0.006;
        if(c.age>c.life&&state==='play') c.state='escape'; }
      else if(c.state==='escape'){ c.vel.y+=dt*3; g.position.addScaledVector(c.vel,dt); g.scale.multiplyScalar(1-dt*0.8); if(g.position.y>8||g.scale.x<0.08) finishCritter(c); continue; }
      else if(c.state==='trapped'){ c.trapT+=dt; g.position.y+=dt*0.9; g.position.x+=Math.sin(c.trapT*5)*0.004; g.rotation.z=Math.sin(c.trapT*4)*0.3;
        if(c.shell){ c.shell.position.copy(g.position); const s=c.r*1.25*(1+Math.sin(c.trapT*10)*0.04); c.shell.scale.set(s,s*1.03,s); }
        if(c.trapT>1.2){ SFX.pop(); burst(g.position,0xffffff,22,2.4,-1,0.6,1); burst(g.position,0xff9ec7,10,2,-1,0.6,1); give(c,c.kind==='spark'?100:50); finishCritter(c); }
        continue; }
      else if(c.state==='out'){ c.outT+=dt; if(c.kind==='dust'){ g.position.y+=dt*1.5; g.rotation.y+=dt*8; } else g.scale.multiplyScalar(1-dt*3); if(c.outT>0.8) finishCritter(c); continue; }
      // 얼굴은 체험자 쪽으로, 통통 튀는 몸짓
      g.lookAt(camPos); const sq=Math.sin(t*6+c.ph)*0.06; u.body.scale.set(1+sq,1-sq,1+sq);
      c.blink-=dt; const bl=c.blink<0.12; if(c.blink<0) c.blink=rnd(2,4); for(const e of u.eyes) e.scale.y=bl?0.15:1;
      if(c.kind==='flame') u.parts.forEach((p,i)=>{ p.scale.y=0.8+Math.abs(Math.sin(t*12+i*2+c.ph))*0.7; });
      if(c.kind==='spark'){ u.parts.forEach((p,i)=>p.scale.setScalar(0.8+Math.abs(Math.sin(t*9+i))*0.6)); if(c.zapT>0){ c.zapT-=dt; u.body.position.x=Math.sin(t*80)*0.03; u.body.scale.multiplyScalar(1.12); } else u.body.position.x=0; }
      if(c.kind==='gold') u.body.rotation.y=Math.sin(t*3)*0.6;
      if(c.wet>0){ c.wet-=dt; u.body.position.y=Math.sin(t*50)*0.01; } }
    for(let i=crit.length-1;i>=0;i--) if(crit[i].state==='gone') crit.splice(i,1);
    // 점수 글자
    for(const p of pops){ p.t+=dt; p.s.position.y+=dt*0.6; p.s.material.opacity=1-Math.max(0,p.t-0.6)/0.6; }
    for(let i=pops.length-1;i>=0;i--) if(pops[i].t>1.2){ const p=pops[i]; w.scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); pops.splice(i,1); }
    for(const b of w.decoBalloons) b.position.y=b.userData.base+Math.sin(t*0.8+b.userData.ph)*0.3;
    topEl.textContent=`점수 ${score} · ${state==='howto'?'설명을 읽어요':state==='intro'?'곧 시작':state==='play'?`남은 ${Math.max(0,Math.ceil(SHOOT_DUR-playT))}초`:'끝!'}`;
    renderer.render(w.scene,w.camera);
  });
  // 점검용
  window.__shoot={ begin:()=>beginGame(), get t(){ return now(); }, get state(){ return state; }, get score(){ return {score,hits:hitsOk,oops,alive:crit.filter(c=>c.state==='fly').length}; },
    seek:s=>{ T0=performance.now()/1000-s; }, aim:(x,y,btn)=>{ mouse.x=x; mouse.y=y; mouse.btn=btn; },
    nearest:()=>{ let b=null,bd=1e9; for(const c of crit){ if(c.state!=='fly') continue; const p=c.g.position.clone().project(w.camera); if(p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1) continue; const d=Math.hypot(p.x,p.y); if(d<bd){ bd=d; b={kind:c.kind,x:p.x,y:p.y}; } } return b; }, exit };
}
