// 보너스 체험: 전투기 조종 (약 40초)
// 체험자가 직접 조종해서 금빛 고리를 지나고 바위·열기구를 피한다. 부딪혀도 추락하지 않고 기체가 흔들리며 컨트롤러가 진동한다.
// 게임(index.html·elec.html·fire.html)에서는 별 3개일 때 import('./bonus_jet.js')로 불러 runJet()을 부르고,
// bonus_jet.html은 이 모듈만 따로 시험해 보는 페이지다.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const JET_DUR=40;   // 비행 시간(초)
const QUEST=/OculusBrowser|Quest|Pico/i.test(navigator.userAgent);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
const ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const rnd=(a,b)=>a+Math.random()*(b-a);
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

/* ---------- 지형: 바다 → 해안 절벽 → 붉은 협곡(메사) → 넓은 골짜기 → 눈 덮인 산맥 ---------- */
function hash(x,y){ const h=Math.sin(x*127.1+y*311.7)*43758.5453; return h-Math.floor(h); }
function noise(x,y){ const ix=Math.floor(x), iy=Math.floor(y), fx=x-ix, fy=y-iy, ux=fx*fx*(3-2*fx), uy=fy*fy*(3-2*fy);
  return lerp(lerp(hash(ix,iy),hash(ix+1,iy),ux),lerp(hash(ix,iy+1),hash(ix+1,iy+1),ux),uy); }
function fbm(x,y,o=5){ let s=0,a=0.5,f=1,n=0; for(let i=0;i<o;i++){ s+=a*noise(x*f,y*f); n+=a; a*=0.5; f*=2.03; } return s/n; }
function ridge(x,y){ let s=0,a=0.5,f=1,n=0; for(let i=0;i<5;i++){ s+=a*(1-Math.abs(noise(x*f,y*f)*2-1))**2; n+=a; a*=0.5; f*=2.1; } return s/n; }
const CZ_END=-1000;
const cx=z=>{ const q=Math.max(z,CZ_END); return 70*Math.sin(-q/400)*ss(0,-160,q); };   // 협곡 가운데 선
function H(x,z){
  const n=fbm(x*0.0025+11,z*0.0025+5);
  let land=18+n*70;
  const dC=z<160?Math.abs(x-cx(z)):1e9;
  const mz=ss(90,-40,z)*ss(-1300,-1120,z)*Math.max(ss(0.36,0.5,fbm(x*0.003,z*0.003+9)),1-ss(170,330,dC));
  land=lerp(land,165+fbm(x*0.006+7,z*0.006)*55,mz);
  land+=ss(-1600,-3300,z)*(300+ridge(x*0.0012,z*0.0012)*680);
  land+=ss(1300,2700,Math.abs(x))*(150+n*320);
  if(z<160){ const w=70+Math.max(0,-z-1000)*0.9; const m=1-ss(w,w+50+25*n,dC); land=lerp(land,-1.5+n*6,m); }
  const coast=ss(80,-40,z+(fbm(x*0.004,3.3)-0.5)*220);
  return lerp(-30,land,coast);
}

/* ---------- 한 번만 만드는 세계 ---------- */
let W=null;
function build(renderer){
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(70,1,0.05,16000);
  const rig=new THREE.Group(), seat=new THREE.Group(); scene.add(rig); rig.add(seat); seat.add(camera);   // rig = 조종사 눈, seat = VR 머리 위치 보정
  // 하늘 · 빛
  const sunDir=V3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(83),THREE.MathUtils.degToRad(12));
  const makeSky=s=>{ const k=new Sky(); k.scale.setScalar(s); const U=k.material.uniforms; U.turbidity.value=5.5; U.rayleigh.value=1.5; U.mieCoefficient.value=0.006; U.mieDirectionalG.value=0.86; U.sunPosition.value.copy(sunDir); return k; };
  scene.add(makeSky(14000));
  { const pm=new THREE.PMREMGenerator(renderer), es=new THREE.Scene(); es.add(makeSky(50)); scene.environment=pm.fromScene(es,0,0.1,100).texture; pm.dispose(); }
  scene.fog=new THREE.Fog(0xc2b2a6,1800,11000);
  const sun=new THREE.DirectionalLight(0xffd9b0,2.6); sun.position.copy(sunDir).multiplyScalar(1000); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xa9c8ff,0x5a4630,0.7));
  // 지형 (협곡 둘레는 촘촘하게)
  { const TN=QUEST?300:420, g=new THREE.PlaneGeometry(2,2,TN,TN); g.rotateX(-Math.PI/2);
    const warp=(v,c,inner,outer)=>{ const a=Math.abs(v), sg=Math.sign(v); return c+sg*(a<0.62?a/0.62*inner:inner+(a-0.62)/0.38*outer); };
    const P=g.attributes.position; for(let i=0;i<P.count;i++){ const x=warp(P.getX(i),0,520,3000), z=warp(P.getZ(i),-560,880,3000); P.setXYZ(i,x,H(x,z),z); }
    g.computeVertexNormals();
    const Nn=g.attributes.normal, col=new Float32Array(P.count*3), c=new THREE.Color(), r=new THREE.Color();
    const SAND=new THREE.Color(0xc9b48a), ROCK=new THREE.Color(0xa4532c), ROCK2=new THREE.Color(0x6e3320), MESA=new THREE.Color(0x9a6640), SCRUB=new THREE.Color(0x6b7438), DARK=new THREE.Color(0x4f463e), SNOW=new THREE.Color(0xf2f5fa);
    for(let i=0;i<P.count;i++){ const x=P.getX(i), y=P.getY(i), z=P.getZ(i), ny=Nn.getY(i), v=fbm(x*0.02,z*0.02,3);
      if(y<3) c.copy(SAND);
      else { const steep=1-ss(0.55,0.86,ny); c.copy(SCRUB).lerp(MESA,ss(50,130,y)); r.copy(ROCK).lerp(ROCK2,0.5+0.5*Math.sin(y*0.33+v*3)); c.lerp(r,steep);
        if(y>360) c.lerp(DARK,ss(360,520,y)*0.6); c.lerp(SNOW,ss(540,700,y)*ss(0.45,0.8,ny)); }
      c.multiplyScalar(0.82+0.36*v); col.set([c.r,c.g,c.b],i*3); }
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    scene.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95,metalness:0}))); }
  // 바다
  const seaTex=(()=>{ const S=256, cv=document.createElement('canvas'); cv.width=cv.height=S; const x=cv.getContext('2d'), im=x.createImageData(S,S);
    const Wv=[]; for(let i=0;i<14;i++) Wv.push([Math.round(rnd(-6,6))||1,Math.round(rnd(-6,6)),rnd(0,6.28),rnd(.3,1)/(i*0.25+1)]);
    for(let py=0;py<S;py++) for(let px=0;px<S;px++){ let dx=0,dy=0; for(const [kx,ky,ph,a] of Wv){ const cc=Math.cos(2*Math.PI*(kx*px+ky*py)/S+ph)*a; dx+=cc*kx; dy+=cc*ky; }
      const n=V3(-dx*0.08,-dy*0.08,1).normalize(), k=(py*S+px)*4; im.data[k]=(n.x*.5+.5)*255; im.data[k+1]=(n.y*.5+.5)*255; im.data[k+2]=(n.z*.5+.5)*255; im.data[k+3]=255; }
    x.putImageData(im,0,0); const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(700,700); t.anisotropy=8; return t; })();
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(40000,40000),new THREE.MeshStandardMaterial({color:0x0b2c40,roughness:0.16,metalness:0.1,normalMap:seaTex,normalScale:new THREE.Vector2(0.35,0.35)}));
  sea.rotation.x=-Math.PI/2; scene.add(sea);
  // 구름
  const cloudTex=(()=>{ const S=256, cv=document.createElement('canvas'); cv.width=cv.height=S; const x=cv.getContext('2d');
    for(let i=0;i<18;i++){ const px=rnd(60,196), py=rnd(80,176), r=rnd(28,72), g=x.createRadialGradient(px,py,0,px,py,r); g.addColorStop(0,'rgba(255,255,255,.5)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,S,S); }
    x.globalCompositeOperation='destination-in'; const m=x.createRadialGradient(S/2,S/2,S*0.2,S/2,S/2,S/2); m.addColorStop(0,'#000'); m.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=m; x.fillRect(0,0,S,S);
    const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; return t; })();
  const cloud=(x,y,z,s,op=0.85)=>{ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:cloudTex,color:0xfff0e4,transparent:true,opacity:op,depthWrite:false})); sp.position.set(x,y,z); sp.scale.setScalar(s); scene.add(sp); };
  for(let i=0;i<(QUEST?22:40);i++){ const x=rnd(-420,380), z=rnd(-1700,-600); if(Math.abs(x-cx(-1080))<90&&z<-1000) continue; cloud(x,rnd(260,700),z,rnd(90,220)); }
  for(let i=0;i<(QUEST?18:30);i++) cloud(rnd(-5000,5000),rnd(500,1100),rnd(2500,7000),rnd(700,1400),0.7);

  // 전투기 모델
  const MAT={ body:new THREE.MeshStandardMaterial({color:0x8e979f,metalness:0.55,roughness:0.42}), dark:new THREE.MeshStandardMaterial({color:0x40464d,metalness:0.5,roughness:0.6}),
    glass:new THREE.MeshStandardMaterial({color:0x1c2c3a,metalness:0.9,roughness:0.06,transparent:true,opacity:0.85}),
    ab:new THREE.MeshBasicMaterial({color:0xff9a3c,transparent:true,opacity:0.75,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}),
    abCore:new THREE.MeshBasicMaterial({color:0x9fd0ff,transparent:true,opacity:0.8,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}) };
  const flat=(pts,depth=0.16)=>{ const s=new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p=>s.lineTo(...p)); return new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false}); };
  const glowTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=64; const x=cv.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.3,'rgba(255,200,140,.6)'); g.addColorStop(1,'rgba(255,140,60,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(cv); })();
  const G={ fus:(()=>{ const g=new THREE.LatheGeometry([[0,0],[0.16,0.6],[0.42,1.8],[0.68,3.4],[0.85,5],[0.95,7],[1.0,10],[0.95,13],[0.8,15],[0.72,15.6],[0,15.6]].map(([r,y])=>new THREE.Vector2(r,y)),22); g.rotateX(Math.PI/2); g.translate(0,0,-8); return g; })(),
    wing:(()=>{ const g=flat([[0.8,-1.6],[6.0,2.6],[6.0,3.6],[0.8,4.4]]); g.rotateX(Math.PI/2); return g; })(),
    tail:(()=>{ const g=flat([[0.6,5.9],[3.3,7.6],[3.3,8.2],[0.6,8.0]],0.12); g.rotateX(Math.PI/2); return g; })(),
    fin:(()=>{ const g=flat([[4.6,0.5],[6.9,3.4],[7.6,3.4],[7.4,0.5]],0.12); g.rotateY(-Math.PI/2); return g; })() };
  function makeJet(){
    const g=new THREE.Group(); g.add(new THREE.Mesh(G.fus,MAT.body));
    const can=new THREE.Mesh(new THREE.SphereGeometry(0.72,22,12),MAT.glass); can.scale.set(0.95,0.78,2.5); can.position.set(0,0.72,-3.6); g.add(can); g.userData.canopy=can;
    for(const s of [1,-1]){ const w=new THREE.Mesh(G.wing,MAT.body); w.position.y=-0.15; w.scale.x=s; g.add(w);
      const t=new THREE.Mesh(G.tail,MAT.body); t.position.y=0.05; t.scale.x=s; g.add(t);
      const f=new THREE.Mesh(G.fin,MAT.body); f.position.set(0.75*s,0.3,0); f.rotation.z=-0.32*s; g.add(f);
      const it=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.85,4.2),MAT.dark); it.position.set(1.0*s,-0.25,-0.4); g.add(it);
      const nz=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.36,0.9,14,1,true),MAT.dark); nz.position.set(0.42*s,0,7.7); nz.rotation.x=Math.PI/2; g.add(nz); }
    const ab=[]; for(const s of [1,-1]){ const o=new THREE.Mesh(new THREE.ConeGeometry(0.36,3.6,12,1,true),MAT.ab); o.rotation.x=-Math.PI/2; o.position.set(0.42*s,0,9.9); g.add(o);
      const i=new THREE.Mesh(new THREE.ConeGeometry(0.22,1.8,10,1,true),MAT.abCore); i.rotation.x=-Math.PI/2; i.position.set(0.42*s,0,9.0); g.add(i);
      const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffb070,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false})); gl.position.set(0.42*s,0,8.4); gl.scale.setScalar(2.4); g.add(gl); ab.push(o,i,gl); }
    g.userData.ab=ab; g.userData.tips=[V3(6.0,-0.15,3.1),V3(-6.0,-0.15,3.1)]; return g; }

  // 내 비행기 + 조종석 (눈 = rig 원점)
  const myJet=makeJet(); myJet.userData.canopy.visible=false; myJet.position.set(0,-1.05,3.9); rig.add(myJet);
  const cockpit=new THREE.Group(); rig.add(cockpit);
  const cDark=new THREE.MeshStandardMaterial({color:0x22272d,roughness:0.85,metalness:0.2}), cFrame=new THREE.MeshStandardMaterial({color:0x3a4048,roughness:0.5,metalness:0.6});
  const coam=new THREE.Mesh(new THREE.BoxGeometry(0.98,0.22,0.55),cDark); coam.position.set(0,-0.34,-0.72); cockpit.add(coam);
  const bow=new THREE.Mesh(new THREE.TorusGeometry(0.53,0.024,8,40,Math.PI),cFrame); bow.position.set(0,-0.28,-0.6); bow.rotation.x=-0.45; cockpit.add(bow);
  const arch=new THREE.Mesh(new THREE.TorusGeometry(0.56,0.035,8,40,Math.PI),cFrame); arch.position.set(0,-0.28,0.5); cockpit.add(arch);
  for(const s of [1,-1]){ const rail=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.06,1.4),cFrame); rail.position.set(0.53*s,-0.29,-0.05); cockpit.add(rail);
    const con=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.1,0.8),cDark); con.position.set(0.37*s,-0.55,-0.05); cockpit.add(con); }
  const stick=new THREE.Group(); stick.position.set(0,-0.92,-0.3); cockpit.add(stick);   // 조종간: 입력에 따라 기울어진다
  { const sh=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.022,0.3,10),cDark); sh.position.y=0.15; stick.add(sh);
    const gr=new THREE.Mesh(new THREE.CapsuleGeometry(0.03,0.07,4,8),cDark); gr.position.y=0.33; stick.add(gr);
    const bt=new THREE.Mesh(new THREE.SphereGeometry(0.012,8,6),new THREE.MeshBasicMaterial({color:0xd8343c})); bt.position.set(0,0.39,-0.02); stick.add(bt); }
  const thr=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.09,0.06),cDark); thr.position.set(-0.36,-0.47,-0.12); cockpit.add(thr);
  const comb=new THREE.Mesh(new THREE.PlaneGeometry(0.17,0.14),new THREE.MeshBasicMaterial({color:0x88ffcc,transparent:true,opacity:0.07,depthWrite:false})); comb.position.set(0,-0.15,-0.6); comb.rotation.x=-0.35; cockpit.add(comb);
  const mfdC=document.createElement('canvas'); mfdC.width=1024; mfdC.height=420; const mfdT=new THREE.CanvasTexture(mfdC); mfdT.colorSpace=THREE.SRGBColorSpace;
  const mfd=new THREE.Mesh(new THREE.PlaneGeometry(0.92,0.38),new THREE.MeshBasicMaterial({map:mfdT,toneMapped:false})); mfd.position.set(0,-0.56,-0.6); mfd.rotation.x=-0.3; cockpit.add(mfd);
  const HUD_W=0.62, HUD_Z=1.6, PPD=512/(2*THREE.MathUtils.radToDeg(Math.atan(HUD_W/2/HUD_Z)));
  const hudC=document.createElement('canvas'); hudC.width=hudC.height=512; const hudT=new THREE.CanvasTexture(hudC);
  const hud=new THREE.Mesh(new THREE.PlaneGeometry(HUD_W,HUD_W),new THREE.MeshBasicMaterial({map:hudT,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false})); hud.position.set(0,0,-HUD_Z); cockpit.add(hud);
  const capC=document.createElement('canvas'); capC.width=1024; capC.height=150; const capT=new THREE.CanvasTexture(capC); capT.colorSpace=THREE.SRGBColorSpace;
  const capMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.0,0.146),new THREE.MeshBasicMaterial({map:capT,transparent:true,depthWrite:false,toneMapped:false})); capMesh.position.set(0,0.36,-1.6); capMesh.visible=false; cockpit.add(capMesh);
  const vig=new THREE.Mesh(new THREE.SphereGeometry(0.2,24,16),new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.BackSide,uniforms:{k:{value:0},red:{value:0}},
    vertexShader:'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:'uniform float k; uniform float red; varying vec3 vP; void main(){ float c=dot(vP,vec3(0.,0.,-1.)); float kk=max(k,red); float a=smoothstep(0.95-0.5*kk,0.55-0.5*kk,c)*kk; gl_FragColor=vec4(0.02+red*0.6,0.0,0.0,clamp(a,0.,0.92)); }'}));
  vig.renderOrder=99; camera.add(vig);
  const fade=new THREE.Mesh(new THREE.SphereGeometry(0.15,16,12),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:1,side:THREE.BackSide,depthTest:false,depthWrite:false}));
  fade.renderOrder=100; camera.add(fade);

  // 편대장 (앞 위쪽에서 길을 보여 준다) + 날개 끝 비행운
  const lead=makeJet(); scene.add(lead);
  class Trail{ constructor(n=46){ this.n=n; this.h=[]; const g=new THREE.BufferGeometry(); this.pos=new Float32Array(n*2*3); this.col=new Float32Array(n*2*3);
      g.setAttribute('position',new THREE.BufferAttribute(this.pos,3)); g.setAttribute('color',new THREE.BufferAttribute(this.col,3));
      const idx=[]; for(let i=0;i<n-1;i++){ const a=i*2; idx.push(a,a+1,a+2,a+1,a+3,a+2); } g.setIndex(idx);
      this.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false})); this.mesh.frustumCulled=false; scene.add(this.mesh); }
    push(p,up,a,t){ this.h.unshift([p.clone(),up.clone(),a,t]); if(this.h.length>this.n) this.h.pop(); }
    clear(){ this.h.length=0; this.col.fill(0); this.mesh.geometry.attributes.color.needsUpdate=true; }
    update(now){ for(let i=0;i<this.n;i++){ const e=this.h[Math.min(i,this.h.length-1)]; if(!e) continue; const age=now-e[3], w=0.05+age*0.5, f=e[2]*(1-i/this.n)*clamp(1-age/0.6,0,1)*(i<this.h.length?1:0);
        for(let s=0;s<2;s++){ const k=(i*2+s)*3, sg=s?1:-1; this.pos[k]=e[0].x+e[1].x*w*sg; this.pos[k+1]=e[0].y+e[1].y*w*sg; this.pos[k+2]=e[0].z+e[1].z*w*sg; this.col[k]=this.col[k+1]=this.col[k+2]=f; } }
      this.mesh.geometry.attributes.position.needsUpdate=true; this.mesh.geometry.attributes.color.needsUpdate=true; } }
  const trails=[new Trail(),new Trail()];
  // 항공모함
  { const C=new THREE.Group(); C.position.set(115,0,1060); C.rotation.y=0.12; scene.add(C);
    const hm=new THREE.MeshStandardMaterial({color:0x59616a,roughness:0.7,metalness:0.3});
    const hull=new THREE.Mesh(new THREE.BoxGeometry(76,18,320),hm); hull.position.y=9; C.add(hull);
    const deck=new THREE.Mesh(new THREE.BoxGeometry(82,1.2,330),new THREE.MeshStandardMaterial({color:0x3a3f45,roughness:0.9})); deck.position.y=18.6; C.add(deck);
    const line=new THREE.MeshBasicMaterial({color:0xd8dccf}); for(let z=-150;z<150;z+=22){ const l=new THREE.Mesh(new THREE.BoxGeometry(0.8,0.1,10),line); l.position.set(-4,19.3,z); C.add(l); }
    const isl=new THREE.Mesh(new THREE.BoxGeometry(12,26,30),hm); isl.position.set(30,32,40); C.add(isl);
    const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.7,16,8),hm); mast.position.set(30,53,40); C.add(mast);
    for(let i=0;i<5;i++){ const j=makeJet(); for(const m of j.userData.ab) m.visible=false; j.position.set(-24+i*0.5,20.2,-90+i*24); j.rotation.y=0.6; C.add(j); }
    const wake=new THREE.Mesh(new THREE.PlaneGeometry(90,700),new THREE.MeshBasicMaterial({color:0xe9f3f6,transparent:true,opacity:0.28,depthWrite:false})); wake.rotation.x=-Math.PI/2; wake.position.set(0,0.3,500); C.add(wake); }

  /* ---------- 비행 길 (미리 계산) ---------- */
  const PTS=[], VS=[]; const add=(x,y,z,v)=>{ PTS.push(V3(x,y,z)); VS.push(v); };
  for(let z=1500;z>0;z-=60) add(0,24,z,1.0);                        // 바다 위 저공비행
  for(let z=0;z>=-1080;z-=40) add(cx(z),30,z,0.95);                 // 붉은 협곡
  const R=260, XE=cx(-1080), ZL=-1080;
  for(let k=1;k<=18;k++){ const th=Math.PI*k/18; add(XE,30+R-R*Math.cos(th),ZL-R*Math.sin(th),0.95-0.3*(1-Math.cos(th))/2); }   // 루프
  for(let j=1;j<=3;j++) add(XE,30+2*R,ZL+80*j,0.65);                // 꼭대기: 반 바퀴 굴러 바로 선다
  for(let z=ZL+300;z<=300;z+=60){ const e=ss(ZL+280,260,z); add(lerp(XE,cx(z),ss(ZL+280,ZL+480,z)),30+2*R*(1-e),z,0.65+0.55*e); }   // 강하
  for(let z=360;z<=1300;z+=60) add(0,lerp(30,26,ss(300,700,z)),z,1.15);   // 바다 → 항공모함 옆
  const curve=new THREE.CatmullRomCurve3(PTS,false,'centripetal');
  const M=3000, L=curve.getLength(), ds=L/M;
  const SP=[], TAN=[], SR=[], SU=[], ST=new Float32Array(M+1), SV=new Float32Array(M+1), BANK=new Float32Array(M+1), SGF=new Float32Array(M+1);
  for(let i=0;i<=M;i++){ const u=i/M; SP.push(curve.getPointAt(u)); TAN.push(curve.getTangentAt(u));
    const f=curve.getUtoTmapping(u)*(PTS.length-1), i0=Math.min(PTS.length-2,Math.floor(f)); SV[i]=lerp(VS[i0],VS[i0+1],f-i0); }
  for(let i=1;i<=M;i++) ST[i]=ST[i-1]+ds/((SV[i]+SV[i-1])/2);
  const VK=ST[M]/JET_DUR; for(let i=0;i<=M;i++){ SV[i]*=VK; ST[i]/=VK; }
  const EV={}; const tAt=c=>{ for(let i=0;i<=M;i++) if(c(i)) return ST[i]; return JET_DUR; };
  EV.canyon=tAt(i=>SP[i].z<20); EV.loop=tAt(i=>SP[i].z<ZL-8); EV.top=tAt(i=>TAN[i].z>0.6&&SP[i].y>300); EV.dive=tAt(i=>ST[i]>EV.top&&TAN[i].y<-0.15); EV.sea=tAt(i=>ST[i]>EV.top&&SP[i].z>150);
  { // 조종 기준 틀: 평행 이동(비틀림 없는 틀) + 꼭대기에서 반 바퀴 굴러 바로 서기
    const up=V3(0,1,0), q=new THREE.Quaternion(), Y=V3(0,1,0), a=V3();
    for(let i=0;i<=M;i++){ const T=TAN[i]; if(i>0){ q.setFromUnitVectors(TAN[i-1],T); up.applyQuaternion(q); } up.addScaledVector(T,-up.dot(T)).normalize();
      const fix=Math.PI*ss(EV.top-0.2,EV.top+1.5,ST[i]); const u2=up.clone().applyAxisAngle(T,fix);
      SU.push(u2); SR.push(V3().crossVectors(T,u2).normalize()); }
    let bank=0;
    for(let i=0;i<=M;i++){ const i1=Math.min(M,i+15), i0=Math.max(0,i-15); a.subVectors(TAN[i1],TAN[i0]).divideScalar((i1-i0)*ds).multiplyScalar(SV[i]*SV[i]);
      const lat=a.dot(SR[i]), vert=a.dot(SU[i])+9.8*Y.dot(SU[i]);
      const target=clamp(Math.atan2(lat,Math.max(4,vert)),-1.15,1.15); bank+=(target-bank)*(1-Math.exp(-(ds/SV[i])/0.35)); BANK[i]=bank;
      SGF[i]=Math.hypot(lat,vert)/9.8; }
  }
  // 길 위의 t초 지점
  function sampleAt(t,o){ // o: {p,T,R,U,bank,g,v,i}
    if(t>=ST[M]){ o.p.copy(SP[M]).addScaledVector(TAN[M],(t-ST[M])*SV[M]); o.T.copy(TAN[M]); o.R.copy(SR[M]); o.U.copy(SU[M]); o.bank=BANK[M]; o.g=1; o.v=SV[M]; o.i=M; return o; }
    if(t<=0){ o.p.copy(SP[0]).addScaledVector(TAN[0],t*SV[0]); o.T.copy(TAN[0]); o.R.copy(SR[0]); o.U.copy(SU[0]); o.bank=0; o.g=1; o.v=SV[0]; o.i=0; return o; }
    let lo=0, hi=M; while(hi-lo>1){ const mid=(lo+hi)>>1; if(ST[mid]<=t) lo=mid; else hi=mid; }
    const f=(t-ST[lo])/(ST[hi]-ST[lo]);
    o.p.lerpVectors(SP[lo],SP[hi],f); o.T.lerpVectors(TAN[lo],TAN[hi],f).normalize(); o.U.lerpVectors(SU[lo],SU[hi],f).normalize(); o.R.crossVectors(o.T,o.U).normalize(); o.U.crossVectors(o.R,o.T);
    o.bank=lerp(BANK[lo],BANK[hi],f); o.g=lerp(SGF[lo],SGF[hi],f); o.v=lerp(SV[lo],SV[hi],f); o.i=lo; return o; }
  const mkS=()=>({p:V3(),T:V3(),R:V3(),U:V3(),bank:0,g:1,v:0,i:0});

  /* ---------- 장애물 · 고리 ---------- */
  // x,y: 조종 기준 틀에서 길 가운데로부터의 오른쪽·위쪽 거리(m)
  const rockMat=(c)=>new THREE.MeshStandardMaterial({color:c,roughness:0.95,flatShading:true});
  const RM={ stack:rockMat(0x7d6a58), hoodoo:rockMat(0xa04e2a), slab:rockMat(0x8f4a2a), boulder:rockMat(0x7a4a30) };
  function rockColumn(r,h,mat){ const pts=[]; for(let k=0;k<=10;k++){ const y=k/10*h; pts.push(new THREE.Vector2(r*(0.85+0.3*hash(k,r*7))*(k===10?0.6:1)*(1-0.25*Math.sin(k*1.3)),y)); } pts.push(new THREE.Vector2(0,h));
    return new THREE.Mesh(new THREE.LatheGeometry(pts,9),mat); }
  const ringMat=()=>new THREE.MeshStandardMaterial({color:0xffc928,emissive:0x8a5a00,emissiveIntensity:1.2,metalness:0.6,roughness:0.3});
  const balloonTex=(()=>{ const cv=document.createElement('canvas'); cv.width=256; cv.height=64; const x=cv.getContext('2d'); const C=['#e8412c','#ffc928','#2a7fd4','#f4f1ea','#38a169','#e8412c','#ffc928','#2a7fd4'];
    C.forEach((c,i)=>{ x.fillStyle=c; x.fillRect(i*32,0,32,64); }); const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; return t; })();
  function balloon(r){ const g=new THREE.Group(); const pts=[]; for(let k=0;k<=16;k++){ const a=k/16*Math.PI; pts.push(new THREE.Vector2(Math.max(0.01,Math.sin(a)*r*(a>Math.PI*0.55?1-(a-Math.PI*0.55)*0.55:1)),-Math.cos(a)*r*1.15)); }
    const env=new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(),24),new THREE.MeshStandardMaterial({map:balloonTex,roughness:0.7,side:THREE.DoubleSide})); g.add(env);
    const bk=new THREE.Mesh(new THREE.BoxGeometry(r*0.22,r*0.16,r*0.22),new THREE.MeshStandardMaterial({color:0x7a5a34,roughness:0.9})); bk.position.y=-r*1.55; g.add(bk);
    const ropes=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([V3(-r*.1,-r*1.47,-r*.1),V3(-r*.35,-r*1.1,-r*.35),V3(r*.1,-r*1.47,r*.1),V3(r*.35,-r*1.1,r*.35),V3(-r*.1,-r*1.47,r*.1),V3(-r*.35,-r*1.1,r*.35),V3(r*.1,-r*1.47,-r*.1),V3(r*.35,-r*1.1,-r*.35)]),new THREE.LineBasicMaterial({color:0x3a2a1a})); g.add(ropes);
    return g; }
  const OB=[]; const S0=mkS();
  function place(t,kind,x=0,y=0,r=9){
    sampleAt(t,S0); const o={t,kind,x,y,r,i:S0.i,done:false,hit:false,mesh:null,wob:0};
    const base=S0.p.clone().addScaledVector(S0.R,x).addScaledVector(S0.U,y);
    const m=new THREE.Matrix4().makeBasis(S0.R,S0.U,S0.T.clone().negate()); const q=new THREE.Quaternion().setFromRotationMatrix(m);
    let mesh;
    if(kind==='ring'){ mesh=new THREE.Mesh(new THREE.TorusGeometry(r,0.7,10,40),ringMat()); mesh.position.copy(base); mesh.quaternion.copy(q); }
    else if(kind==='stack'||kind==='hoodoo'){ const h=kind==='stack'?S0.p.y+75:S0.p.y+95; mesh=rockColumn(r,h+30,RM[kind]); mesh.position.set(base.x,-30,base.z); mesh.rotation.y=rnd(0,6); }
    else if(kind==='arch'){ mesh=new THREE.Group(); const sl=new THREE.Mesh(new THREE.BoxGeometry(170,34,20,6,3,2),RM.slab); sl.position.y=17; mesh.add(sl);
      for(let k=0;k<7;k++){ const b=new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(5,9)),RM.boulder); b.position.set(rnd(-70,70),rnd(0,4),rnd(-6,6)); mesh.add(b); }
      mesh.position.copy(base); mesh.quaternion.copy(q); }
    else if(kind==='ridge'){ mesh=new THREE.Group(); for(let k=0;k<16;k++){ const s=rnd(8,15); const b=new THREE.Mesh(new THREE.DodecahedronGeometry(s),RM.boulder); b.position.set(-80+k*10.6+rnd(-3,3),-s*0.7+rnd(-3,2),rnd(-6,6)); b.rotation.set(rnd(0,6),rnd(0,6),0); mesh.add(b); }
      const fill=new THREE.Mesh(new THREE.BoxGeometry(170,60,14),RM.boulder); fill.position.y=-34; mesh.add(fill);
      mesh.position.copy(base); mesh.quaternion.copy(q); }
    else if(kind==='balloon'){ mesh=balloon(r); mesh.position.copy(base); mesh.rotation.y=rnd(0,6); }
    scene.add(mesh); o.mesh=mesh; o.home=mesh.position.clone(); OB.push(o); return o; }
  const seg=(a,b,f)=>a+(b-a)*f;
  const A=[0,EV.canyon], B=[EV.canyon,EV.loop], C=[EV.loop,EV.top], D=[EV.top,EV.sea], E=[EV.sea,JET_DUR];
  // 바다: 고리로 손 풀기 → 바다 바위기둥 피하기
  place(seg(...A,0.16),'ring',0,4); place(seg(...A,0.32),'ring',24,12); place(seg(...A,0.47),'stack',0,0,8);
  place(seg(...A,0.6),'ring',-22,2); place(seg(...A,0.76),'stack',-17,0,7); place(seg(...A,0.76),'stack',17,0,7); place(seg(...A,0.9),'ring',0,-2);
  // 협곡: 바위기둥, 머리 위 바위다리(낮게), 무너진 바위 둑(높게)
  place(seg(...B,0.1),'hoodoo',12,0,8); place(seg(...B,0.22),'hoodoo',-12,0,8); place(seg(...B,0.34),'arch',0,6);
  place(seg(...B,0.43),'ring',0,-8); place(seg(...B,0.53),'hoodoo',0,0,9); place(seg(...B,0.62),'ring',-18,0);
  place(seg(...B,0.72),'ridge',0,2); place(seg(...B,0.8),'ring',0,16); place(seg(...B,0.9),'hoodoo',16,0,7); place(seg(...B,0.9),'hoodoo',-16,0,7);
  // 루프: 고리
  place(seg(...C,0.35),'ring',0,0); place(seg(...C,0.72),'ring',0,0);
  // 하늘: 열기구 사이로
  place(seg(...D,0.14),'balloon',-6,4,12); place(seg(...D,0.3),'balloon',16,-6,12); place(seg(...D,0.42),'ring',-20,10);
  place(seg(...D,0.56),'balloon',0,0,13); place(seg(...D,0.7),'ring',15,-10); place(seg(...D,0.84),'balloon',-14,8,12);
  // 마지막 바다: 바위기둥 → 고리 → 항공모함
  place(seg(...E,0.18),'ring',0,6); place(seg(...E,0.38),'stack',6,0,8); place(seg(...E,0.58),'ring',-15,4);
  const RINGS=OB.filter(o=>o.kind==='ring').length;

  return { scene,camera,rig,seat,cockpit,stick,hud,hudC,hudT,PPD,mfdC,mfdT,capC,capT,capMesh,vig,fade,lead,trails,seaTex,sampleAt,mkS,EV,OB,RINGS,SV,M,ST };
}

/* ---------- 실행 ---------- */
// renderer: 게임과 같이 쓰는 WebGLRenderer. onExit({rings,ringsTotal,hits}): 끝나고 돌아갈 때. again: 끝 화면에 "다시 타기"도 보여 줄지
export async function runJet({renderer,onExit,again=false}){
  if(!W) W=build(renderer);
  const w=W, vrNow=()=>renderer.xr.isPresenting;
  const saved={tm:renderer.toneMapping,te:renderer.toneMappingExposure,sh:renderer.shadowMap.enabled};
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=0.62; renderer.shadowMap.enabled=false;
  const size=()=>{ const s=renderer.getSize(new THREE.Vector2()); w.camera.aspect=s.x/s.y; w.camera.updateProjectionMatrix(); }; size(); addEventListener('resize',size);
  document.body.classList.add('jet-on');
  // 화면 글씨 (PC)
  const css=document.createElement('style'); css.textContent=`
    body.jet-on > *:not(#stage):not(.jet-ui):not(script):not(style){display:none!important}
    .jet-ui{position:fixed;font-family:"Noto Sans KR",system-ui,sans-serif;color:#eaf2f6;z-index:50}
    .jet-cap{left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 22px);max-width:calc(100% - 32px);box-sizing:border-box;padding:10px 18px;border-radius:14px;background:rgba(8,16,24,.86);border:1px solid rgba(125,255,176,.35);font-weight:700;font-size:17px;text-align:center}
    .jet-cap b{color:#7dffb0;margin-right:6px}
    .jet-help{top:calc(env(safe-area-inset-top,0px) + 14px);left:max(16px,env(safe-area-inset-left,0px));font-size:13px;color:#9fb3c1}
    .jet-score{top:calc(env(safe-area-inset-top,0px) + 12px);right:max(16px,env(safe-area-inset-right,0px));font:700 16px ui-monospace,Consolas,monospace;color:#7dffb0;background:rgba(8,16,24,.7);padding:6px 12px;border-radius:10px;font-variant-numeric:tabular-nums}
    .jet-end{inset:0;display:grid;place-items:center;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));background:rgba(5,8,12,.6)}
    .jet-end .card{background:rgba(8,16,24,.92);border:1px solid rgba(125,255,176,.35);border-radius:22px;padding:28px;max-width:480px;width:100%;box-sizing:border-box;display:grid;gap:14px}
    .jet-end .k{font:400 18px "Black Han Sans","Noto Sans KR",sans-serif;color:#7dffb0;letter-spacing:.08em}
    .jet-end h2{margin:0;font:400 44px/1.1 "Black Han Sans","Noto Sans KR",sans-serif}
    .jet-end p{margin:0;color:#c9d6df;line-height:1.6;font-variant-numeric:tabular-nums}
    .jet-end .row{display:flex;flex-wrap:wrap;gap:10px}
    .jet-end button{font:700 17px "Noto Sans KR",sans-serif;border:0;border-radius:999px;padding:13px 22px;cursor:pointer;background:#ffc928;color:#1b1400}
    .jet-end button.g{background:transparent;color:#eaf2f6;border:1px solid rgba(125,255,176,.35)}
    .jet-end button:focus-visible{outline:3px solid #7dffb0;outline-offset:3px}`;
  document.head.appendChild(css);
  const mk=(cls,html='')=>{ const d=document.createElement('div'); d.className='jet-ui '+cls; d.innerHTML=html; document.body.appendChild(d); return d; };
  const capEl=mk('jet-cap'); capEl.hidden=true;
  const helpEl=mk('jet-help','방향키·WASD 또는 화면을 끌어서 조종해요'); helpEl.hidden=vrNow();
  const scoreEl=mk('jet-score');
  let endEl=null;

  // 소리
  let ac=null; const SND={};
  try{ ac=new (window.AudioContext||window.webkitAudioContext)();
    const master=ac.createGain(); master.gain.value=0.9; master.connect(ac.destination); SND.master=master;
    const len=ac.sampleRate*2, wb=ac.createBuffer(1,len,ac.sampleRate), bb=ac.createBuffer(1,len,ac.sampleRate), wd=wb.getChannelData(0), bd=bb.getChannelData(0); let last=0;
    for(let i=0;i<len;i++){ wd[i]=Math.random()*2-1; last=(last+0.02*wd[i])/1.02; bd[i]=last*3.5; }
    SND.wb=wb;
    const loop=(buf,type,f,q)=>{ const s=ac.createBufferSource(); s.buffer=buf; s.loop=true; const fl=ac.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q; const g=ac.createGain(); g.gain.value=0; s.connect(fl).connect(g).connect(master); s.start(); return {s,f:fl,g}; };
    SND.rumble=loop(bb,'lowpass',260,0.7); SND.roar=loop(wb,'bandpass',900,0.6); SND.wind=loop(wb,'highpass',2600,0.5);
  }catch(e){ ac=null; }
  const setG=(o,v)=>{ if(ac&&o) o.g.gain.setTargetAtTime(v,ac.currentTime,0.08); };
  const tone=(f,d,peak=0.12,type='sine',at=0)=>{ if(!ac) return; const t=ac.currentTime+at, o=ac.createOscillator(), g=ac.createGain(); o.type=type; o.frequency.value=f; g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+d); o.connect(g).connect(SND.master); o.start(t); o.stop(t+d+0.02); };
  const beep=()=>{ tone(1350,0.09); tone(1350,0.09,0.12,'sine',0.13); };
  const ding=()=>{ tone(1320,0.25,0.18,'triangle'); tone(1980,0.35,0.12,'triangle',0.07); };
  const bump=()=>{ if(!ac) return; const t=ac.currentTime, s=ac.createBufferSource(); s.buffer=SND.wb; const f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=380; const g=ac.createGain();
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(1.1,t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,t+0.6); s.connect(f).connect(g).connect(SND.master); s.start(t); s.stop(t+0.65); tone(180,0.25,0.25,'square'); };

  // 무전 자막
  function showCap(who,msg){ capEl.innerHTML=''; const b=document.createElement('b'); b.textContent=who; capEl.append(b,msg); capEl.hidden=vrNow();
    const x=w.capC.getContext('2d'); x.clearRect(0,0,1024,150); x.fillStyle='rgba(8,16,24,.86)'; x.beginPath(); x.roundRect(4,4,1016,142,30); x.fill(); x.strokeStyle='rgba(125,255,176,.5)'; x.lineWidth=4; x.stroke();
    x.textBaseline='middle'; x.font='700 40px "Noto Sans KR",sans-serif'; const ww=x.measureText(who).width+18, mw=x.measureText(msg).width, sx=512-(ww+mw)/2;
    x.textAlign='left'; x.fillStyle='#7dffb0'; x.fillText(who,sx,76); x.fillStyle='#eaf2f6'; x.fillText(msg,sx+ww,76);
    w.capT.needsUpdate=true; w.capMesh.visible=vrNow(); beep(); }
  const hideCap=()=>{ capEl.hidden=true; w.capMesh.visible=false; };
  const EV=w.EV;
  const CAPS=[[0.2,'편대장','조종간을 움직여 봐! 금빛 고리는 통과, 바위는 피해!'],[EV.canyon-1.2,'편대장','협곡 진입! 바위기둥 조심해!'],[EV.loop-1.0,'편대장','루프 들어간다! 고리를 따라가!'],
    [EV.top,'편대장','하늘이 발밑에! 반 바퀴 굴러서 바로 서!'],[EV.top+1.6,'2번기','열기구다! 사이로 빠져나가!'],[EV.sea+0.5,'편대장','바다로 내려간다! 항공모함까지 가자!']];

  // 입력
  const keys={}; const kd=e=>{ keys[e.code]=true; if(e.code==='Escape') exit(); if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault(); }, ku=e=>{ keys[e.code]=false; };
  addEventListener('keydown',kd); addEventListener('keyup',ku);
  let drag=null; const pd=e=>{ if(e.target.closest&&e.target.closest('.jet-end')) return; drag={x:e.clientX,y:e.clientY,dx:0,dy:0}; }, pm=e=>{ if(drag){ drag.dx=e.clientX-drag.x; drag.dy=e.clientY-drag.y; } }, pu=()=>{ drag=null; };
  addEventListener('pointerdown',pd); addEventListener('pointermove',pm); addEventListener('pointerup',pu); addEventListener('pointercancel',pu);
  let tiltRef=null, trigPrev=false;
  const _qc=new THREE.Quaternion(), _qr=new THREE.Quaternion(), _eu=new THREE.Euler(0,0,0,'YXZ');
  function readInput(){
    let sx=0, sy=0, trig=false;
    if(vrNow()){ const ses=renderer.xr.getSession(), fr=renderer.xr.getFrame(), ref=renderer.xr.getReferenceSpace(); let gripUsed=false;
      for(const src of ses.inputSources){ const gp=src.gamepad; if(!gp) continue;
        const ax=gp.axes, x=ax.length>=4?ax[2]:ax[0]||0, y=ax.length>=4?ax[3]:ax[1]||0;
        if(Math.abs(x)>0.12&&Math.abs(x)>Math.abs(sx)) sx=x; if(Math.abs(y)>0.12&&Math.abs(-y)>Math.abs(sy)) sy=-y;   // 스틱 위 = 위로
        if(gp.buttons[0]?.pressed) trig=true;
        if(gp.buttons[1]?.pressed&&!gripUsed&&fr&&ref){ const pose=fr.getPose(src.gripSpace||src.targetRaySpace,ref);   // 쥐기 버튼을 누른 채 손을 기울이면 진짜 조종간처럼
          if(pose){ const o=pose.transform.orientation; _qc.set(o.x,o.y,o.z,o.w); if(!tiltRef||tiltRef.src!==src) tiltRef={src,q:_qc.clone()};
            _qr.copy(tiltRef.q).invert().multiply(_qc); _eu.setFromQuaternion(_qr,'YXZ'); sx=clamp(-_eu.z/0.45,-1,1); sy=clamp(_eu.x/0.4,-1,1); gripUsed=true; } } }
      if(!gripUsed) tiltRef=null; }
    else { if(keys.ArrowLeft||keys.KeyA) sx-=1; if(keys.ArrowRight||keys.KeyD) sx+=1; if(keys.ArrowUp||keys.KeyW) sy+=1; if(keys.ArrowDown||keys.KeyS) sy-=1;
      if(drag){ sx+=clamp(drag.dx/110,-1,1); sy+=clamp(-drag.dy/110,-1,1); } sx=clamp(sx,-1,1); sy=clamp(sy,-1,1); }
    return {sx,sy,trig}; }
  function haptic(p,ms){ if(!vrNow()) return; for(const src of renderer.xr.getSession().inputSources){ const h=src.gamepad?.hapticActuators?.[0]; try{ h?.pulse?.(p,ms); }catch(e){} } }

  // 상태
  const S=w.mkS(), SL=w.mkS(), pos=new THREE.Vector3(), q=new THREE.Quaternion(), qa=new THREE.Quaternion(), m4=new THREE.Matrix4(), tmp=new THREE.Vector3(), fwd=new THREE.Vector3(), rt=new THREE.Vector3(), up=new THREE.Vector3(), eu=new THREE.Euler();
  let state='fly', T0=performance.now()/1000, ox=0, oy=0, vx=0, vy=0, isx=0, isy=0, rings=0, hits=0, shake=0, red=0, capI=0, lastHit=-9, frame=0, calib=!vrNow(), doneT=0;
  for(const o of w.OB){ o.done=false; o.hit=false; o.wob=0; o.mesh.position.copy(o.home); if(o.kind==='ring'){ o.mesh.material.color.setHex(0xffc928); o.mesh.material.emissive.setHex(0x8a5a00); o.mesh.scale.setScalar(1); } }
  w.trails.forEach(t=>t.clear()); w.fade.material.opacity=1; w.fade.visible=true; w.seat.position.set(0,0,0); w.camera.position.set(0,0,0); w.camera.quaternion.identity();
  const corridor=t=>{ // 움직일 수 있는 범위: [좌우, 아래, 위]
    if(t<EV.canyon-0.8) return [60,-12,45];
    if(t<EV.loop) return [36,-20,40];
    if(t<EV.sea) return [60,-45,60];
    return [60,-14,45]; };
  const hitLog=[]; function hitFx(why){ hitLog.push([why,+now().toFixed(2),+ox.toFixed(1),+oy.toFixed(1)]); hits++; shake=1; red=0.8; lastHit=now(); bump(); haptic(1.0,260); setTimeout(()=>haptic(0.6,160),300); }
  const now=()=>performance.now()/1000-T0;

  function drawHUD(spd,alt,hdg,pitch,bank,G){
    const x=w.hudC.getContext('2d'); x.clearRect(0,0,512,512); x.strokeStyle=x.fillStyle='#7dffb0'; x.lineWidth=3; x.font='700 30px ui-monospace,Consolas,monospace'; x.textBaseline='middle';
    x.save(); x.beginPath(); x.rect(70,60,372,392); x.clip(); x.translate(256,256); x.rotate(-bank);
    for(let d=-90;d<=90;d+=10){ const y=-(d-pitch)*w.PPD; if(Math.abs(y)>300) continue; const ww=d===0?300:110;
      x.setLineDash(d<0?[14,10]:[]); x.beginPath(); x.moveTo(-ww/2-40,y); x.lineTo(-40,y); x.moveTo(40,y); x.lineTo(ww/2+40,y); x.stroke(); }
    x.setLineDash([]); x.restore();
    x.beginPath(); x.arc(256,256,11,0,7); x.moveTo(245,256); x.lineTo(222,256); x.moveTo(267,256); x.lineTo(290,256); x.moveTo(256,245); x.lineTo(256,232); x.stroke();
    x.textAlign='center'; for(let k=-3;k<=3;k++){ const h=Math.round(hdg/10)*10+k*10, xx=256+(h-hdg)*7; if(xx<120||xx>392) continue; x.beginPath(); x.moveTo(xx,40); x.lineTo(xx,h%30===0?24:32); x.stroke(); }
    x.strokeRect(14,232,112,48); x.fillText(String(Math.round(spd)),70,257); x.strokeRect(386,232,112,48); x.fillText(String(Math.round(alt)),442,257);
    x.font='700 20px ui-monospace,Consolas,monospace'; x.fillText('KM/H',70,298); x.fillText('ALT M',442,298);
    x.font='700 30px ui-monospace,Consolas,monospace'; x.textAlign='left'; x.fillStyle=G>6?'#ffd27a':'#7dffb0'; x.fillText('G '+G.toFixed(1),24,470);
    x.textAlign='right'; x.fillStyle='#ffc928'; x.fillText(`◯ ${rings}/${w.RINGS}`,488,470);
    if(red>0.2){ x.textAlign='center'; x.fillStyle='#ff6b5a'; x.font='700 40px "Noto Sans KR",sans-serif'; x.fillText('충돌!',256,150); }
    w.hudT.needsUpdate=true; }
  function drawMFD(t,spd,pitch,bank){
    const x=w.mfdC.getContext('2d'); x.fillStyle='#1b1f24'; x.fillRect(0,0,1024,420);
    const scr=(c0,label)=>{ x.fillStyle='#0a0f0c'; x.fillRect(c0-150,40,300,300); x.strokeStyle='#3a434c'; x.lineWidth=10; x.strokeRect(c0-155,35,310,310); x.fillStyle='#6f7a84'; x.font='700 22px sans-serif'; x.textAlign='center'; x.fillText(label,c0,385); };
    scr(180,'RADAR'); scr(512,'ATTITUDE'); scr(844,'MISSION');
    x.save(); x.beginPath(); x.rect(30,40,300,300); x.clip(); x.strokeStyle='#2fbf6a'; x.lineWidth=2; for(const r of [50,100,140]){ x.beginPath(); x.arc(180,310,r*2,Math.PI*1.25,Math.PI*1.75); x.stroke(); }
    const a=Math.PI*1.5+Math.sin(t*1.6)*0.75; x.strokeStyle='#7dffb0'; x.lineWidth=4; x.beginPath(); x.moveTo(180,310); x.lineTo(180+Math.cos(a)*290,310+Math.sin(a)*290); x.stroke(); x.restore();
    x.save(); x.beginPath(); x.rect(362,40,300,300); x.clip(); x.translate(512,190); x.rotate(-bank); x.fillStyle='#2b6fb0'; x.fillRect(-300,-600+pitch*5,600,600); x.fillStyle='#7a4a2a'; x.fillRect(-300,pitch*5,600,600); x.restore();
    x.strokeStyle='#ffc928'; x.lineWidth=5; x.beginPath(); x.moveTo(472,190); x.lineTo(500,190); x.moveTo(524,190); x.lineTo(552,190); x.stroke();
    x.fillStyle='#7dffb0'; x.font='700 30px ui-monospace,Consolas,monospace'; x.textAlign='left';
    x.fillText(`고리  ${rings}/${w.RINGS}`,716,110); x.fillStyle=hits?'#ffb070':'#7dffb0'; x.fillText(`충돌  ${hits}`,716,160); x.fillStyle='#7dffb0'; x.fillText(`남은 ${Math.max(0,Math.ceil(JET_DUR-t))}초`,716,210);
    w.mfdT.needsUpdate=true; }

  function finish(){ state='done'; doneT=now(); hideCap(); helpEl.hidden=true;
    const msg=`금빛 고리 ${rings}/${w.RINGS}개 통과 · 충돌 ${hits}번`;
    if(vrNow()) showCap('관제탑',`임무 완료! ${msg} · 트리거를 누르면 돌아가요`);
    else { endEl=mk('jet-end',`<div class="card"><div class="k">임무 완료</div><h2>${hits===0?'완벽한 비행!':'멋진 비행이었어요!'}</h2><p>${msg}</p><div class="row">${again?'<button type="button" class="g" data-a="again">다시 타기</button>':''}<button type="button" data-a="exit">${again?'처음으로':'돌아가기'}</button></div></div>`);
      endEl.addEventListener('click',e=>{ const a=e.target.closest('button')?.dataset.a; if(a==='exit') exit(); else if(a==='again') restart(); }); } }
  function cleanup(){ removeEventListener('keydown',kd); removeEventListener('keyup',ku); removeEventListener('pointerdown',pd); removeEventListener('pointermove',pm); removeEventListener('pointerup',pu); removeEventListener('pointercancel',pu); removeEventListener('resize',size);
    for(const el of [capEl,helpEl,scoreEl,endEl,css]) el?.remove(); document.body.classList.remove('jet-on'); w.capMesh.visible=false;
    if(ac){ try{ ac.close(); }catch(e){} }
    renderer.setAnimationLoop(null); renderer.toneMapping=saved.tm; renderer.toneMappingExposure=saved.te; renderer.shadowMap.enabled=saved.sh; }
  let exiting=false;
  function exit(){ if(exiting) return; exiting=true; const res={rings,ringsTotal:w.RINGS,hits}; cleanup(); onExit&&onExit(res); }
  function restart(){ cleanup(); runJet({renderer,onExit,again}); }

  const clock=new THREE.Clock();
  let quitHold=0;   // B·Y 버튼을 2초 누르고 있으면 나가기
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(clock.getDelta(),0.05), vr=vrNow(); frame++;
    { let b=false; if(vr) for(const src of renderer.xr.getSession().inputSources) if(src.gamepad?.buttons?.[5]?.pressed) b=true;
      quitHold=b?(quitHold||performance.now()):0; if(b&&frame%12===0) haptic(0.25,40);
      if(quitHold&&performance.now()-quitHold>=2000) exit(); }
    if(vr&&!calib){ const fr=renderer.xr.getFrame(), ref=renderer.xr.getReferenceSpace(); const vp=fr&&ref&&fr.getViewerPose(ref);   // 머리 위치를 조종석 눈 위치로
      if(vp){ const p=vp.transform.position; w.seat.position.set(-p.x,-p.y,-p.z); calib=true; } }
    const t=now(), inp=state==='fly'?readInput():{sx:0,sy:0,trig:vr?readInput().trig:false};
    // 조종: 스틱 → 길 가운데에서 비켜 나는 속도 (부드럽게)
    isx+=(inp.sx-isx)*Math.min(1,dt*6); isy+=(inp.sy-isy)*Math.min(1,dt*6);
    vx+=(isx*34-vx)*Math.min(1,dt*3.5); vy+=(isy*28-vy)*Math.min(1,dt*3.5);
    const [cw,ymin,ymax]=corridor(t); ox=clamp(ox+vx*dt,-cw,cw); oy=clamp(oy+vy*dt,ymin,ymax);
    w.sampleAt(t,S); pos.copy(S.p).addScaledVector(S.R,ox).addScaledVector(S.U,oy);
    // 땅에 너무 가까우면 쿵 → 위로 밀어 올린다 (추락하지 않음)
    const gnd=Math.max(0,H(pos.x,pos.z));
    if(pos.y<gnd+7&&state==='fly'){ const need=gnd+7-pos.y; oy+=need/Math.max(0.35,S.U.y); pos.y=gnd+7; if(t-lastHit>0.9) hitFx("ground"); }
    // 자세: 길 방향 + 자동 기울기 + 내 조종
    m4.makeBasis(S.R,S.U,tmp.copy(S.T).negate()); q.setFromRotationMatrix(m4);
    const bankV=S.bank+isx*0.55+(vx/34)*0.25, pitchV=isy*0.16;
    q.multiply(qa.setFromEuler(eu.set(pitchV,-isx*0.12,-bankV,'YXZ')));
    if(shake>0){ shake=Math.max(0,shake-dt*1.6); const a=shake*shake*0.06; q.multiply(qa.setFromEuler(eu.set(rnd(-a,a),rnd(-a,a),rnd(-a*1.6,a*1.6)))); }
    w.rig.position.copy(pos); w.rig.quaternion.copy(q);
    w.stick.rotation.set(-isy*0.35,0,-isx*0.35);
    // 편대장: 앞 위쪽에서 길 안내
    w.sampleAt(t+1.1,SL); const lp=SL.p.clone().addScaledVector(SL.R,-30).addScaledVector(SL.U,62);
    w.lead.position.copy(lp); m4.makeBasis(SL.R,SL.U,tmp.copy(SL.T).negate()); w.lead.quaternion.setFromRotationMatrix(m4).multiply(qa.setFromAxisAngle(new THREE.Vector3(0,0,1),-SL.bank));
    for(const m of w.lead.userData.ab){ m.visible=true; if(m.isSprite) m.scale.setScalar(2.2*(0.9+Math.random()*0.2)); else m.scale.set(1,0.8*(0.85+Math.random()*0.3),1); }
    up.set(0,1,0).applyQuaternion(w.lead.quaternion); const ta=clamp((SL.g*0.6-2.6)/3,0,0.3);
    w.lead.userData.tips.forEach((tp,n)=>w.trails[n].push(tmp.copy(tp).applyQuaternion(w.lead.quaternion).add(w.lead.position),up,ta,t)); w.trails.forEach(tr=>tr.update(t));
    // 고리 · 장애물 판정 (그 지점을 지나는 순간)
    for(const o of w.OB){
      if(o.kind==='balloon'){ o.mesh.position.y=o.home.y+Math.sin(t*0.8+o.home.x)*1.2; }
      if(o.wob>0){ o.wob=Math.max(0,o.wob-dt*2); o.mesh.position.x=o.home.x+Math.sin(t*40)*o.wob*1.5; }
      if(o.kind==='ring'&&o.done&&o.mesh.scale.x<1.35) o.mesh.scale.multiplyScalar(1+dt*0.8);
      if(o.done||state!=='fly'||S.i<o.i) continue; o.done=true;
      const dx=ox-o.x, dy=oy-o.y, PR=3.2;
      if(o.kind==='ring'){ if(Math.hypot(dx,dy)<o.r-1.2){ rings++; ding(); haptic(0.35,60); o.mesh.material.color.setHex(0x7dffb0); o.mesh.material.emissive.setHex(0x1f7a46); } continue; }
      let hit=false;
      if(o.kind==='stack'||o.kind==='hoodoo') hit=Math.abs(dx)<o.r+PR;
      else if(o.kind==='arch') hit=oy>o.y-PR;
      else if(o.kind==='ridge') hit=oy<o.y+PR;
      else if(o.kind==='balloon') hit=Math.hypot(dx,dy)<o.r+PR;
      if(hit){ o.hit=true; o.wob=1; if(t-lastHit>0.3) hitFx(o.kind+"@"+o.t.toFixed(1)); }
    }
    // 숫자 · 계기
    fwd.set(0,0,-1).applyQuaternion(q); rt.set(1,0,0).applyQuaternion(q); up.set(0,1,0).applyQuaternion(q);
    const pitch=THREE.MathUtils.radToDeg(Math.asin(clamp(fwd.y,-1,1))), bank=Math.atan2(-rt.y,up.y), hdg=(THREE.MathUtils.radToDeg(Math.atan2(fwd.x,-fwd.z))+360)%360;
    const G=clamp(1+(S.g-1)*0.6+Math.abs(isy)*0.8,-1,7.5);
    if(frame%2===0) drawHUD(S.v*3.6,pos.y,hdg,pitch,bank,G);
    if(frame%4===0) drawMFD(t,S.v*3.6,pitch,bank);
    scoreEl.textContent=`고리 ${rings}/${w.RINGS} · 충돌 ${hits} · ${Math.max(0,Math.ceil(JET_DUR-t))}초`;
    red=Math.max(0,red-dt*1.5); const U=w.vig.material.uniforms; U.k.value+=((state==='fly'?clamp((G-4.2)/3,0,0.7):0)-U.k.value)*Math.min(1,dt*4); U.red.value=red*0.7;
    w.seaTex.offset.x+=dt*0.02; w.seaTex.offset.y+=dt*0.013;
    w.fade.material.opacity=Math.max(0,1-t*2.5); w.fade.visible=w.fade.material.opacity>0.001;
    if(state==='fly'){ while(capI<CAPS.length&&t>=CAPS[capI][0]){ showCap(CAPS[capI][1],CAPS[capI][2]); capI++; } if(t>=JET_DUR) finish(); }
    else if(vr&&t-doneT>1.0&&inp.trig&&!trigPrev) exit();
    trigPrev=inp.trig;
    if(ac){ const sp=S.v/300; setG(SND.rumble,0.55); setG(SND.roar,0.12+sp*0.25+Math.abs(isy)*0.08); SND.roar&&SND.roar.f.frequency.setTargetAtTime(600+sp*900,ac.currentTime,0.1); setG(SND.wind,0.04+sp*sp*0.18+Math.abs(isx)*0.06); }
    renderer.render(w.scene,w.camera);
  });
  // 점검용
  window.__jet={ get t(){ return now(); }, get state(){ return state; }, EV, get score(){ return {rings,hits,total:w.RINGS}; }, seek:s=>{ T0=performance.now()/1000-s; for(const o of w.OB) o.done=o.t<s; w.trails.forEach(tr=>tr.clear()); }, setStick:(x,y)=>{ keys.ArrowLeft=x<0; keys.ArrowRight=x>0; keys.ArrowUp=y>0; keys.ArrowDown=y<0; }, get hitLog(){ return hitLog; }, get off(){ return {ox:+ox.toFixed(1),oy:+oy.toFixed(1)}; }, exit };
}
