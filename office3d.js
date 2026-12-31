/* AI 직원 섹션의 360도 3D 오피스.
   사무실 모습은 'JANGWORKS 360° 오피스' 원안 그대로다(네이비·골드, 업무 구역·촬영 코너·회의·라운지·탕비).
   index.html의 평면 사무실이 의뢰 한 건의 이야기를 진행하고, 이 파일은 그 상태(window.JW_OFFICE)를 읽어
   누가 무슨 일을 하는지를 말풍선으로만 보여 준다. 직원들은 원안 배치의 제자리에서 일하다가, 문서를 넘길 때는 통로로 뛰어가 건넨다.
   3D를 못 그리는 기기와 '움직임 줄이기' 설정에서는 아무것도 하지 않아 평면 사무실이 그대로 보인다. */
(function(){
'use strict';
var fl=document.getElementById('floor');
if(!fl||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var base=document.currentScript&&document.currentScript.src||location.href;
var started=false;
var io=new IntersectionObserver(function(es){
  if(started||!es.some(function(e){return e.isIntersecting}))return;
  started=true;io.disconnect();
  var s=document.createElement('script');s.src=new URL('assets/three.r128.min.js',base).href;
  s.onload=function(){try{init()}catch(e){console.error(e);teardown()}};
  document.head.appendChild(s);
},{rootMargin:'120% 0px'});
io.observe(fl);

var layer=null,alive=false;
function teardown(){alive=false;fl.classList.remove('is3d');if(layer)layer.remove();var O=window.JW_OFFICE;if(O){O.pace=1;delete O.there}}

function init(){
var O=window.JW_OFFICE,THREE=window.THREE;if(!O||!THREE)return;
var COARSE=matchMedia('(pointer:coarse)').matches;
var phone=matchMedia('(max-width:599px)');

layer=document.createElement('div');layer.className='o3d';
layer.innerHTML='<canvas></canvas><div class="ov"></div><span class="tip">끌면 360° 회전 · ＋/－로 확대</span>'
  +'<div class="ctl"><button type="button" class="zin" tabindex="-1" title="확대">＋</button><button type="button" class="zout" tabindex="-1" title="축소">－</button>'
  +'<button type="button" class="turn" tabindex="-1">↻ 90°</button><button type="button" class="home" tabindex="-1">처음</button></div>';
var canvas=layer.firstChild,ov=layer.children[1],tip=layer.children[2],turnBtn=layer.querySelector('.turn');
var renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,COARSE?1.5:2));
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.shadowMap.enabled=!COARSE;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
fl.appendChild(layer);fl.classList.add('is3d');alive=true;

var scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,2,.5,300);

/* ---------- 재료와 도형 ---------- */
var NAVY=0x0D1B3E,GOLD=0xC8A24A,CREAM=0xFBF3DF,WOOD=0xD9A86C,WHITE=0xFFFFFF,INK=0x15161C;
var mats={};
function M(c,o){
  var k=c+(o?JSON.stringify(o):'');
  if(!mats[k]){var m=new THREE.MeshStandardMaterial(Object.assign({roughness:.84,metalness:0},o||{}));m.color.setHex(c).convertSRGBToLinear();
    if(o&&o.emissive!==undefined)m.emissive.setHex(o.emissive).convertSRGBToLinear();mats[k]=m}
  return mats[k];
}
function add(m,x,y,z,p,sh){m.position.set(x,y,z);if(sh!==false){m.castShadow=true;m.receiveShadow=true}(p||scene).add(m);return m}
function box(w,h,d,mat,x,y,z,p,sh){return add(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat),x,y,z,p,sh)}
function cyl(rt,rb,h,mat,x,y,z,p,seg){return add(new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||20),mat),x,y,z,p)}
function sph(r,mat,x,y,z,p){return add(new THREE.Mesh(new THREE.SphereGeometry(r,22,16),mat),x,y,z,p)}
function rboxGeo(w,h,d,r){
  r=Math.max(.005,Math.min(r,w/2-.002,d/2-.002,h/2-.002));
  var b=r*.6,hw=w/2,hd=d/2,s=new THREE.Shape();
  s.moveTo(-hw+r,-hd);s.lineTo(hw-r,-hd);s.quadraticCurveTo(hw,-hd,hw,-hd+r);
  s.lineTo(hw,hd-r);s.quadraticCurveTo(hw,hd,hw-r,hd);
  s.lineTo(-hw+r,hd);s.quadraticCurveTo(-hw,hd,-hw,hd-r);
  s.lineTo(-hw,-hd+r);s.quadraticCurveTo(-hw,-hd,-hw+r,-hd);
  var depth=Math.max(.001,h-2*b);
  var g=new THREE.ExtrudeGeometry(s,{depth:depth,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:3,steps:1,curveSegments:5});
  g.translate(0,0,-depth/2);g.rotateX(-Math.PI/2);return g;
}
function rbox(w,h,d,r,mat,x,y,z,p){return add(new THREE.Mesh(rboxGeo(w,h,d,r),mat),x,y,z,p)}
function tex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);var t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}
function panel(w,h,t,p,x,y,z){return add(new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t})),x,y,z,p,false)}
var seed=11;function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
var FONT=getComputedStyle(document.body).fontFamily||'sans-serif';


/* ---------- 조명과 방(원안: 16 x 11, 벽 높이 3.2) ---------- */
scene.add(new THREE.HemisphereLight(0xffffff,0xf1dcae,.78));
var sun=new THREE.DirectionalLight(0xfff0d2,.85);sun.position.set(9,18,7);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:50});
sun.shadow.bias=-.0005;sun.shadow.normalBias=.03;sun.shadow.radius=3;scene.add(sun);
const W=16,D=11,H=3.2,T=.3,canvasTex=tex;
function buildRoom(){
  // 받침대
  rbox(W+2*T+.9,.5,D+2*T+.9,.22,M(NAVY),0,-.31,0);
  rbox(W+2*T+.3,.08,D+2*T+.3,.03,M(GOLD),0,-.04,0);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(90,90),new THREE.ShadowMaterial({opacity:.16}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.57;ground.receiveShadow=true;scene.add(ground);
  // 마루
  const planks=canvasTex(1024,704,(g,w,h)=>{
    g.fillStyle='#E7C08A';g.fillRect(0,0,w,h);
    const rows=11,rh=h/rows;
    for(let r=0;r<rows;r++){
      let x=-(r%2)*90-rnd()*60;
      while(x<w){
        const len=150+rnd()*110,t=rnd();
        g.fillStyle=t<.33?'#E9C592':t<.66?'#E2B87F':'#EDCB9A';
        g.fillRect(x,r*rh,len,rh);
        g.fillStyle='rgba(120,78,30,.22)';g.fillRect(x+len-2,r*rh,2,rh);
        x+=len;
      }
      g.fillStyle='rgba(120,78,30,.25)';g.fillRect(0,r*rh,w,2);
    }
  });
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshStandardMaterial({map:planks,roughness:.9}));
  floor.rotation.x=-Math.PI/2;floor.position.y=.002;floor.receiveShadow=true;scene.add(floor);
}

const walls={};
function buildWalls(){
  const wm=M(0xF7EAD3),cap=M(0xEAD8B5);
  const def={
    N:{n:[0,-1],size:[W+2*T,H,T],pos:[0,H/2,-D/2-T/2]},
    S:{n:[0,1], size:[W+2*T,H,T],pos:[0,H/2,D/2+T/2]},
    W:{n:[-1,0],size:[T,H,D],pos:[-W/2-T/2,H/2,0]},
    E:{n:[1,0], size:[T,H,D],pos:[W/2+T/2,H/2,0]}
  };
  for(const k in def){
    const d=def[k],g=new THREE.Group(),deco=new THREE.Group();
    const m=box(d.size[0],d.size[1],d.size[2],wm,d.pos[0],d.pos[1],d.pos[2],g,false);
    m.receiveShadow=true;
    box(d.size[0]+.04,.1,d.size[2]+.04,cap,d.pos[0],H+.05,d.pos[2],g,false);
    g.add(deco);scene.add(g);
    walls[k]={group:g,deco,n:d.n,s:1};
  }
}
/* 벽 안쪽 면에 장식을 붙인다. item은 +z를 앞면으로 만든 그룹 */
function onWall(side,item,u,y){
  const o=.02;
  if(side==='N'){item.position.set(u,y,-D/2+o)}
  if(side==='S'){item.position.set(u,y,D/2-o);item.rotation.y=Math.PI}
  if(side==='W'){item.position.set(-W/2+o,y,u);item.rotation.y=Math.PI/2}
  if(side==='E'){item.position.set(W/2-o,y,u);item.rotation.y=-Math.PI/2}
  walls[side].deco.add(item);return item;
}

function windowItem(w,h){
  const g=new THREE.Group();
  box(w+.2,h+.2,.1,M(WHITE),0,0,.05,g,false);
  const sky=canvasTex(256,192,(c,cw,ch)=>{
    const gr=c.createLinearGradient(0,0,0,ch);gr.addColorStop(0,'#BFE3FF');gr.addColorStop(1,'#EAF6FF');
    c.fillStyle=gr;c.fillRect(0,0,cw,ch);c.fillStyle='rgba(255,255,255,.9)';
    [[60,60,26],[92,66,20],[180,110,22],[206,116,16]].forEach(p=>{c.beginPath();c.arc(p[0],p[1],p[2],0,7);c.fill()});
  });
  panel(w,h,sky,g,0,0,.105);
  box(.06,h,.04,M(WHITE),0,0,.12,g,false);box(w,.06,.04,M(WHITE),0,0,.12,g,false);
  box(w+.36,.08,.22,M(WHITE),0,-h/2-.12,.1,g,false);
  return g;
}
function frameItem(w,h,bg,fg){
  const g=new THREE.Group();
  box(w+.12,h+.12,.06,M(NAVY),0,0,.03,g,false);
  panel(w,h,canvasTex(128,160,(c,cw,ch)=>{
    c.fillStyle=bg;c.fillRect(0,0,cw,ch);c.fillStyle=fg;
    c.beginPath();c.arc(cw*.5,ch*.4,cw*.24,0,7);c.fill();c.fillRect(cw*.2,ch*.72,cw*.6,ch*.06);c.fillRect(cw*.3,ch*.83,cw*.4,ch*.05);
  }),g,0,0,.065);
  return g;
}
function buildWallDeco(){
  // 북쪽: 창문 셋 + 강의용 스크린
  [-5.6,-2.9,-.2].forEach(u=>onWall('N',windowItem(2,1.5),u,1.95));
  const screen=new THREE.Group();
  box(3.3,1.95,.08,M(NAVY),0,0,.04,screen,false);
  panel(3.1,1.75,canvasTex(620,350,(c,w,h)=>{
    c.fillStyle='#FFFFFF';c.fillRect(0,0,w,h);
    c.fillStyle='#0D1B3E';c.font='800 34px '+FONT;c.fillText('JANGWORKS AI CLASS',34,58);
    c.fillStyle='#C8A24A';c.fillRect(34,74,120,6);
    const bars=[.35,.5,.42,.68,.8,.95];
    bars.forEach((v,i)=>{c.fillStyle=i%2?'#C8A24A':'#0D1B3E';const bh=v*190;c.fillRect(48+i*88,310-bh,56,bh)});
    c.fillStyle='rgba(13,27,62,.25)';c.fillRect(34,310,552,3);
  }),screen,0,0,.085);
  onWall('N',screen,4.4,1.9);
  // 서쪽: 액자 셋, 시계
  onWall('W',frameItem(.8,1,'#FBF3DF','#C8A24A'),.2,2.05);
  onWall('W',frameItem(.8,1,'#0D1B3E','#FBF3DF'),1.3,2.05);
  onWall('W',frameItem(.8,1,'#F4D27C','#0D1B3E'),2.4,2.05);
  // 남쪽: 로고 간판과 시계
  const sign=new THREE.Group();
  box(4.2,.9,.08,M(NAVY),0,0,.04,sign,false);
  panel(4,.7,canvasTex(800,140,(c,w,h)=>{
    c.fillStyle='#0D1B3E';c.fillRect(0,0,w,h);c.fillStyle='#C8A24A';
    c.font='800 84px '+FONT;c.textAlign='center';c.textBaseline='middle';c.fillText('JANGWORKS',w/2,h/2+4);
  }),sign,0,0,.085);
  onWall('S',sign,-1.5,2.15);
  const clock=new THREE.Group();
  const face=cyl(.38,.38,.06,M(WHITE),0,0,.03,clock);face.rotation.x=Math.PI/2;face.castShadow=false;
  const ring=add(new THREE.Mesh(new THREE.TorusGeometry(.38,.04,10,36),M(NAVY)),0,0,.06,clock,false);
  box(.04,.24,.02,M(NAVY),0,.1,.07,clock,false);const hand=box(.18,.035,.02,M(GOLD),.08,0,.07,clock,false);
  onWall('S',clock,4.2,2.3);
  // 동쪽: 출입문과 머그 선반
  const door=new THREE.Group();
  box(1.5,2.5,.08,M(WHITE),0,0,.04,door,false);
  box(1.26,2.3,.06,M(NAVY),0,-.04,.08,door,false);
  box(.5,.7,.02,M(0xBFE3FF,{emissive:0x9cc8ee,emissiveIntensity:.25}),0,.5,.115,door,false);
  sph(.07,M(GOLD),.45,-.15,.14,door).castShadow=false;
  onWall('E',door,-.3,1.25);
  const tag=new THREE.Group();
  box(1.5,.36,.06,M(GOLD),0,0,.03,tag,false);
  panel(1.4,.28,canvasTex(350,70,(c,w,h)=>{c.fillStyle='#C8A24A';c.fillRect(0,0,w,h);c.fillStyle='#0D1B3E';c.font='800 40px '+FONT;c.textAlign='center';c.textBaseline='middle';c.fillText('강의 운영실',w/2,h/2+2)}),tag,0,0,.065);
  onWall('E',tag,-.3,2.78);
  const shelf=new THREE.Group();
  box(2.2,.07,.34,M(WOOD),0,0,.17,shelf,false);
  [0xC8A24A,0x0D1B3E,0xE86A5C,0x6FB7A8,0xFBF3DF,0xC8A24A].forEach((c,i)=>cyl(.09,.08,.18,M(c),-.85+i*.34,.125,.18,shelf).castShadow=false);
  onWall('E',shelf,3.9,1.75);
}

function rug(w,d,c,x,z,round){
  if(round){const m=cyl(w,w,.035,M(c),x,.02,z,null,48);m.castShadow=false;const i=cyl(w*.8,w*.8,.04,M(0xFDF8EA),x,.022,z,null,48);i.castShadow=false;return}
  const o=rbox(w,.035,d,.3,M(c),x,.02,z);o.castShadow=false;
  const i=rbox(w-.5,.04,d-.5,.2,M(0xFDF8EA),x,.022,z);i.castShadow=false;
}
function plant(x,z,s){
  s=s||1;const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);scene.add(g);
  cyl(.26,.2,.4,M(0xFDF8EA),0,.2,0,g);cyl(.27,.27,.06,M(GOLD),0,.4,0,g);
  const leaf=M(0x3FA37A),leaf2=M(0x2F8A66);
  sph(.34,leaf,0,.78,0,g);sph(.26,leaf2,.2,.62,.1,g);sph(.25,leaf,-.2,.66,-.08,g);sph(.22,leaf2,.02,1.05,.05,g);
  return g;
}
function chair(x,z,rot,color,parent){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;(parent||scene).add(g);
  cyl(.24,.26,.04,M(0x3a4160),0,.03,0,g);cyl(.04,.04,.4,M(0x3a4160),0,.24,0,g);
  rbox(.52,.1,.5,.05,M(color),0,.46,0,g);rbox(.5,.5,.1,.05,M(color),0,.8,-.24,g);
  return g;
}
function buildFurniture(){
  // 업무 구역
  rug(7.4,5,0x6FB7A8,-2,-.6);
  // 라운지(남서)
  rug(3.6,2.9,GOLD,-6,3.55);
  const sofa=new THREE.Group();sofa.position.set(-7.15,0,3.55);sofa.rotation.y=Math.PI/2;scene.add(sofa);
  rbox(2.3,.42,.9,.12,M(NAVY),0,.24,0,sofa);rbox(2.3,.62,.26,.11,M(NAVY),0,.66,-.36,sofa);
  rbox(.26,.36,.9,.1,M(NAVY),-1.08,.56,0,sofa);rbox(.26,.36,.9,.1,M(NAVY),1.08,.56,0,sofa);
  rbox(.42,.38,.14,.06,M(GOLD),.7,.63,-.2,sofa).rotation.x=-.2;
  cyl(.62,.62,.07,M(WOOD),-5.45,.4,3.55,null,36);cyl(.07,.07,.36,M(WOOD),-5.45,.19,3.55);cyl(.3,.3,.03,M(WOOD),-5.45,.02,3.55);
  cyl(.07,.06,.11,M(0xE86A5C),-5.6,.49,3.4).castShadow=false;rbox(.36,.04,.26,.01,M(0xFDF8EA),-5.3,.455,3.7).castShadow=false;
  // 스탠드 조명
  cyl(.2,.22,.04,M(NAVY),-7.3,.02,1.55);cyl(.03,.03,1.7,M(NAVY),-7.3,.87,1.55,null,10);
  cyl(.2,.3,.36,M(0xFFE7A6,{emissive:0xffd36b,emissiveIntensity:.6}),-7.3,1.86,1.55);
  // 책장(서쪽 벽 앞)
  const bs=new THREE.Group();bs.position.set(-7.72,0,-3.7);scene.add(bs);
  rbox(.5,2.3,2,.04,M(WOOD),0,1.15,0,bs);
  const bookC=[0x0D1B3E,0xC8A24A,0xE86A5C,0x6FB7A8,0xFDF8EA,0x7C8CD9];
  for(let s=0;s<4;s++){
    box(.44,.04,1.9,M(0xC4925A),.04,.3+s*.52,0,bs,false);
    let zz=-.86;while(zz<.8){const bw=.08+rnd()*.07,bh=.28+rnd()*.14;box(.3,bh,bw,M(bookC[(rnd()*6)|0]),.12,.32+s*.52+bh/2,zz+bw/2,bs,false);zz+=bw+.012;if(rnd()<.12)zz+=.22}
  }
  // 복합기
  rbox(.8,.75,.7,.05,M(0xFDF8EA),-7.45,.38,-1.2);rbox(.84,.22,.74,.05,M(0xE6E9F2),-7.45,.86,-1.2);box(.5,.02,.3,M(WHITE),-7.2,.985,-1.2,null,false);
  // 탕비(동남): 카운터, 커피머신, 정수기
  rbox(.75,.9,2.5,.06,M(0xFDF8EA),7.55,.45,3.9);rbox(.8,.07,2.56,.03,M(WOOD),7.55,.93,3.9);
  rbox(.42,.5,.4,.05,M(NAVY),7.6,1.22,4.6);cyl(.05,.05,.1,M(GOLD),7.42,1.02,4.6).castShadow=false;
  cyl(.09,.08,.16,M(0xE86A5C),7.5,1.05,3.5).castShadow=false;cyl(.09,.08,.16,M(0x6FB7A8),7.5,1.05,3.2).castShadow=false;
  rbox(.46,1.05,.46,.05,M(WHITE),7.55,.53,1.85);cyl(.17,.19,.42,M(0x9DD3F5,{transparent:true,opacity:.85}),7.55,1.27,1.85);
  // 회의(동남 안쪽): 원형 테이블
  rug(2.05,0,0x7C8CD9,4.3,3.05,true);
  cyl(.95,.95,.08,M(WHITE),4.3,.74,3.05,null,40);cyl(.09,.09,.7,M(NAVY),4.3,.37,3.05);cyl(.4,.44,.04,M(NAVY),4.3,.02,3.05);
  rbox(.4,.03,.28,.01,M(0xE6E9F2),4.1,.795,2.9).castShadow=false;cyl(.06,.055,.11,M(GOLD),4.7,.835,3.25).castShadow=false;
  // 촬영 코너(북동): 삼각대 카메라와 링라이트
  rug(3.4,2.6,NAVY,4.4,-3.6);
  const tri=new THREE.Group();tri.position.set(4.4,0,-2.2);scene.add(tri);
  for(let i=0;i<3;i++){const a=i*2.094+.5,l=cyl(.03,.03,1.35,M(0x3a4160),Math.sin(a)*.25,.63,Math.cos(a)*.25,tri,8);l.rotation.z=-Math.sin(a)*.38;l.rotation.x=Math.cos(a)*.38}
  rbox(.36,.24,.26,.04,M(NAVY),0,1.38,0,tri);const lens=cyl(.09,.1,.16,M(0x3a4160),0,1.38,-.2,tri);lens.rotation.x=Math.PI/2;
  sph(.035,M(0xE86A5C,{emissive:0xff3b2f,emissiveIntensity:.9}),.12,1.52,-.1,tri).castShadow=false;
  const rl=new THREE.Group();rl.position.set(5.75,0,-2.45);rl.rotation.y=-.5;scene.add(rl);
  cyl(.2,.22,.04,M(0x3a4160),0,.02,0,rl);cyl(.025,.025,1.5,M(0x3a4160),0,.77,0,rl,8);
  add(new THREE.Mesh(new THREE.TorusGeometry(.34,.06,12,36),M(0xFFF6D6,{emissive:0xfff0b8,emissiveIntensity:.95})),0,1.72,0,rl);
  // 화분
  plant(-7.3,5,1.15);plant(7.3,-4.9,1.2);plant(1.6,-4.95,.95);plant(-3.9,4.95,.9);plant(7.35,.95,.85);plant(.9,4.95,1.05);
}

/* ---------- 캐릭터 ---------- */
function makePerson(o){
  var root=new THREE.Group();scene.add(root);
  var rig=new THREE.Group();root.add(rig);rig.scale.setScalar(o.scale||1);
  var skin=M(o.skin||0xFFE2CC),shirt=M(o.shirt),pants=M(o.pants||0x2E3A5F),hair=M(o.hair||INK),shoe=M(0x232842),dark=M(INK);
  var hip=new THREE.Group();hip.position.y=.44;rig.add(hip);
  var thighs=[],knees=[],arms=[];
  [-1,1].forEach(function(sx){
    var th=new THREE.Group();th.position.set(sx*.13,0,0);hip.add(th);cyl(.11,.105,.24,pants,0,-.11,0,th,12);
    var kn=new THREE.Group();kn.position.y=-.22;th.add(kn);cyl(.1,.095,.2,pants,0,-.1,0,kn,12);rbox(.2,.1,.3,.04,shoe,0,-.18,.05,kn);
    thighs.push(th);knees.push(kn);
  });
  cyl(.235,.29,.46,shirt,0,.23,0,hip);var sh=sph(.235,shirt,0,.46,0,hip);sh.scale.y=.5;
  if(o.blazer){ /* 대표: 흰 이너와 라펠, 금색 펜던트 */
    var v=box(.17,.26,.02,M(WHITE),0,.33,.255,hip,false);v.rotation.x=-.13;
    [-1,1].forEach(function(sx){var l=box(.07,.3,.025,M(o.lapel),sx*.105,.32,.262,hip,false);l.rotation.x=-.13;l.rotation.z=sx*.32});
    sph(.028,M(0xC9A24A,{metalness:.3,roughness:.4}),0,.4,.275,hip).castShadow=false;
  }else{var c=box(.13,.08,.02,M(WHITE),0,.42,.245,hip,false);c.rotation.x=-.2}
  [-1,1].forEach(function(sx){
    var arm=new THREE.Group();arm.position.set(sx*.27,.42,0);hip.add(arm);
    cyl(.075,.07,.32,shirt,0,-.16,0,arm,12);sph(.082,skin,0,-.35,0,arm);arm.rotation.z=sx*.2;arms.push(arm);
  });
  var head=new THREE.Group();head.position.y=.82;hip.add(head);
  sph(.4,skin,0,0,0,head);
  [-1,1].forEach(function(sx){sph(.047,dark,sx*.145,.01,.368,head).castShadow=false;var ch=sph(.07,M(0xF4A3A3),sx*.25,-.1,.3,head);ch.scale.z=.25;ch.castShadow=false});
  var cap=add(new THREE.Mesh(new THREE.SphereGeometry(.43,24,14,0,Math.PI*2,0,1.72),hair),0,.01,0,head);cap.rotation.x=-.5;
  var st=o.style;
  if(st==='long'){var b=sph(.44,hair,0,-.14,-.1,head);b.scale.set(1,1.12,.78)}
  if(st==='bob'){var b2=sph(.45,hair,0,-.04,-.09,head);b2.scale.set(1.02,.9,.8)}
  if(st==='bun')sph(.17,hair,0,.44,-.14,head);
  if(st==='pigtails'){sph(.16,hair,-.42,.02,-.06,head);sph(.16,hair,.42,.02,-.06,head)}
  if(st==='curly'){for(var i=0;i<8;i++){var a=i*.785;sph(.17,hair,Math.sin(a)*.3,.26+((i%2)*.06),Math.cos(a)*.26-.08,head)}sph(.2,hair,0,.4,-.05,head)}
  if(st==='spiky'){for(var j=0;j<5;j++){var s=cyl(0,.1,.22,hair,(j-2)*.13,.42-Math.abs(j-2)*.04,-.02,head,8);s.rotation.z=-(j-2)*.28}}
  if(st==='beret'){var be=sph(.36,M(o.shirt),.04,.3,-.04,head);be.scale.set(1.15,.42,1.1);sph(.04,M(o.shirt),.04,.46,-.04,head)}
  if(st==='wavy'){ /* 대표: 앞머리 없이 이마를 드러낸, 끝이 살짝 뻗는 검은 웨이브 단발 */
    var bk=sph(.46,hair,0,-.06,-.08,head);bk.scale.set(1.06,.98,.84);
    [-1,1].forEach(function(sx){sph(.19,hair,sx*.36,-.08,.02,head);sph(.165,hair,sx*.4,-.27,.0,head);sph(.12,hair,sx*.46,-.4,.03,head)});
    var lip=sph(.035,M(0xD9706E),0,-.14,.375,head);lip.scale.set(1.5,.6,.5);lip.castShadow=false;
  }
  if(o.glasses){[-1,1].forEach(function(sx){add(new THREE.Mesh(new THREE.TorusGeometry(.095,.018,8,18),dark),sx*.145,.01,.385,head,false)});box(.1,.02,.02,dark,0,.01,.4,head,false)}
  var paper=new THREE.Group();paper.position.set(0,.3,.4);paper.rotation.x=-.5;hip.add(paper);
  box(.3,.38,.02,M(WHITE),0,0,0,paper,false);box(.2,.025,.022,M(0x9FB0CA),0,.08,.002,paper,false);box(.2,.025,.022,M(0x9FB0CA),0,0,.002,paper,false);
  var mark=box(.24,.03,.024,M(0xE5372B),0,-.09,.003,paper,false);mark.rotation.z=.2;paper.visible=false;
  return {root:root,hip:hip,thighs:thighs,knees:knees,arms:arms,head:head,paper:paper,mark:mark,scale:o.scale||1,
          seat:0,yaw:0,px:null,pz:null,ph:rnd()*6.28,moving:0,
          ax:[0,0],az:[-.2,.2]};
}
buildRoom();buildWalls();buildWallDeco();buildFurniture();

/* ---------- 통로: 업무 구역을 한 바퀴 도는 길. 직원들은 이 길로 뛰어다닌다 ---------- */
var PATH=[[-6.1,-3.75],[2.2,-3.75],[2.2,2.25],[-6.1,2.25]],NP=PATH.length;
var SEG=PATH.map(function(p,i){var q=PATH[(i+1)%NP];return Math.hypot(q[0]-p[0],q[1]-p[1])});
var PATHLEN=SEG.reduce(function(a,b){return a+b},0);
function loopS(x,z){var best=1e9,bs=0,acc=0;
  for(var i=0;i<NP;i++){var a=PATH[i],b=PATH[(i+1)%NP],t=((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/(SEG[i]*SEG[i]);t=Math.max(0,Math.min(1,t));
    var d=Math.hypot(a[0]+(b[0]-a[0])*t-x,a[1]+(b[1]-a[1])*t-z);if(d<best){best=d;bs=acc+t*SEG[i]}acc+=SEG[i]}
  return bs}
function loopP(s){s=((s%PATHLEN)+PATHLEN)%PATHLEN;var i=0;while(i<NP-1&&s>SEG[i]){s-=SEG[i];i++}
  var a=PATH[i],b=PATH[(i+1)%NP],t=Math.min(1,s/SEG[i]);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
function loopPath(s1,s2){ /* s1에서 s2까지 가까운 쪽으로 도는 꼭짓점들 */
  var fwd=((s2-s1)%PATHLEN+PATHLEN)%PATHLEN,dir=fwd<=PATHLEN/2?1:-1,dist=dir>0?fwd:PATHLEN-fwd,mid=[],acc=0;
  for(var i=0;i<NP;i++){var off=dir>0?((acc-s1)%PATHLEN+PATHLEN)%PATHLEN:((s1-acc)%PATHLEN+PATHLEN)%PATHLEN;if(off>.01&&off<dist-.01)mid.push([off,PATH[i]]);acc+=SEG[i]}
  mid.sort(function(a,b){return a[0]-b[0]});var pts=mid.map(function(m){return m[1]});pts.push(loopP(s2));return pts}

/* ---------- 직원 열두 명을 원안의 자리에 앉힌다 ---------- */
var SK=[0xFFD9B8,0xF2C29B,0xD9A074,0xB27A52,0x8A5A3A],HR=[0x2A2230,0x5A3A28,0x8B5A2B,0x1B1E2E,0xC98B3C,0x6A5ACD];
/* 일하다 툭툭 던지는 말. 차례가 아닌 직원도 제 일을 하고 있다 */
var CHAT={a1:['새 의뢰 메일 왔어요','의뢰 카드 정리 중','담당자 연락처 확인!'],a3:['일정 겹치는지 볼게요','조건 확인 완료','장소·인원 체크'],a4:['캘린더에 올렸어요','리마인드 예약!','이동 시간 계산 중'],
 a9:['대상 분석부터 볼게요','차시 구성 짜는 중','실습 비중 올려요'],a5:['교안 구조 잡는 중','사례를 업무에 맞춰요','흐름 다시 점검'],a6:['슬라이드 초안 작업 중','도식 하나 더!','예시 화면 교체'],
 a7:['강사 노트 쓰는 중','시연 순서 정리','예상 질문 추가'],a8:['복습 카드 만드는 중','핵심만 뽑을게요','퀴즈 세 개 추가'],a11:['실습 자료 준비 중','가상 데이터 생성!','모범답안 정리'],
 a10:['강의 이력 기록 중','후기 정리했어요','포트폴리오 갱신'],a12:['자료 묶는 중','폴더 정리 완료','백업해 둘게요'],a0:['빠진 것 없는지 확인','다음 단계 넘겨요','마감 체크!']};
var THANKS=['고마워요!','확인할게요','바로 볼게요','받았어요!'],ASK=['이거 한번 봐 주세요','여기 맞는지 볼래요?','자료 받아 가요'];
function el(cls){var e=document.createElement('div');e.className=cls;ov.appendChild(e);return e}
var actors=[],byModel=new Map();
function actor(a,home,look,boss){
  var p=makePerson(look);p.root.position.set(home.x,0,home.z);p.root.rotation.y=p.yaw=home.yaw||0;p.seat=home.seated?1:0;
  var A={a:a,p:p,home:home,boss:!!boss,pos:[home.x,home.z],path:[],goal:null,arrived:true,waiters:[],say:el('say'+(boss?' boss':'')),txt:'',cls:'',
         scr:null,glow:0,chat:'',chatUntil:0,react:'',reactUntil:0,errand:null,errandLeave:0,mv:0,s:0};
  actors.push(A);byModel.set(a,A);return A;
}
function staff(id,home,look){var a=O.Q.find(function(q){return q.id===id});return a?actor(a,home,look):null}
/* 책상 한 자리. 사람은 로컬 +z 쪽에 앉아 모니터(-z)를 본다 */
function station(x,z,rot,id,look,chairColor){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;scene.add(g);
  rbox(1.55,.08,.76,.035,M(WHITE),0,.74,0,g);
  [[-.68,-.3],[.68,-.3],[-.68,.3],[.68,.3]].forEach(function(p){cyl(.035,.035,.7,M(WOOD),p[0],.35,p[1],g,10)});
  cyl(.12,.14,.03,M(NAVY),0,.795,-.2,g);cyl(.025,.025,.2,M(NAVY),0,.89,-.2,g,10);
  rbox(.74,.44,.05,.02,M(NAVY),0,1.14,-.2,g);
  var scr=new THREE.MeshStandardMaterial({roughness:.6});scr.color.setHex(0xDDEBFF).convertSRGBToLinear();scr.emissive.setHex(0xbcd6ff).convertSRGBToLinear();scr.emissiveIntensity=.55;
  box(.66,.36,.01,scr,0,1.14,-.17,g,false);
  rbox(.46,.025,.16,.01,M(0xE6E9F2),0,.795,.14,g).castShadow=false;
  cyl(.05,.045,.1,M(GOLD),.55,.83,.2,g).castShadow=false;
  chair(0,.74,Math.PI,chairColor,g);
  var north=Math.cos(rot)<0,px=x+Math.sin(rot)*.72,pz=z+Math.cos(rot)*.72;
  var A=staff(id,{x:px,z:pz,yaw:rot+Math.PI,seated:true,seatH:.5,desk:true,out:north?[[px+.62,pz-.5],[px+.62,-3.75]]:[[px+.62,pz+.5],[px+.62,2.25]]},look);if(A)A.scr=scr;
}
(function(){
  var cols=[-3.7,-2,-.3],cz=-.6;
  station(cols[0],cz-.4,Math.PI,'a1',{skin:SK[0],hair:HR[0],shirt:0xE86A5C,style:'bob'},0x7C8CD9);
  station(cols[1],cz-.4,Math.PI,'a3',{skin:SK[3],hair:HR[3],shirt:0xFDF8EA,style:'curly'},0xE86A5C);
  station(cols[2],cz-.4,Math.PI,'a4',{skin:SK[1],hair:HR[1],shirt:0x7C8CD9,style:'short',glasses:1},0x7C8CD9);
  station(cols[0],cz+.4,0,'a9',{skin:SK[2],hair:HR[2],shirt:0xC8A24A,style:'bun'},0xC8A24A);
  station(cols[1],cz+.4,0,'a5',{skin:SK[1],hair:HR[0],shirt:0xFDF8EA,style:'long',glasses:1},0x7C8CD9);
  station(cols[2],cz+.4,0,'a6',{skin:SK[4],hair:HR[0],shirt:0x6FB7A8,style:'short'},0xC8A24A);
  /* 회의 테이블: 테이블을 돌아 통로 모퉁이로 나간다 */
  var mc=[4.3,3.05],EXIT=Math.atan2(2.25-mc[1],2.2-mc[0]);
  function arcOut(ang){var pts=[],d=Math.atan2(Math.sin(EXIT-ang),Math.cos(EXIT-ang)),n=Math.max(1,Math.ceil(Math.abs(d)/.45));
    for(var i=0;i<=n;i++){var a=ang+d*i/n;pts.push([mc[0]+Math.cos(a)*2.25,mc[1]+Math.sin(a)*2.25])}pts.push([2.2,2.25]);return pts}
  [['a7',.4,{skin:SK[1],hair:HR[4],shirt:0xE86A5C,style:'long'}],['a8',2.5,{skin:SK[3],hair:HR[3],shirt:0xFDF8EA,style:'pigtails'}],['a11',4.3,{skin:SK[0],hair:HR[1],shirt:0x6FB7A8,style:'bun'}]].forEach(function(d){
    var x=mc[0]+Math.cos(d[1])*1.42,z=mc[1]+Math.sin(d[1])*1.42;cyl(.24,.2,.48,M(NAVY),x,.24,z);
    staff(d[0],{x:x,z:z,yaw:Math.atan2(-Math.cos(d[1]),-Math.sin(d[1])),seated:true,seatH:.5,out:arcOut(d[1])},d[2]);
  });
  staff('a0',{x:mc[0]+Math.cos(5.6)*1.75,z:mc[1]+Math.sin(5.6)*1.75,yaw:Math.atan2(-Math.cos(5.6),-Math.sin(5.6)),out:arcOut(5.6)},{skin:SK[2],hair:HR[3],shirt:0xC8A24A,style:'short',glasses:1});
  var sf=staff('a10',{x:-6.95,z:3.3,yaw:Math.PI/2,seated:true,seatH:.46,desk:true,out:[[-6.15,2.75],[-6.1,2.25]]},{skin:SK[4],hair:HR[3],shirt:0xFDF8EA,style:'curly'});
  if(sf){var lap=new THREE.Group();lap.position.set(0,.09,.34);sf.p.hip.add(lap);rbox(.44,.03,.3,.012,M(0xE6E9F2),0,0,0,lap);var lid=rbox(.44,.3,.025,.012,M(NAVY),0,.15,.16,lap);lid.rotation.x=.25;sf.lap=lap}
  /* 보관: 책장 앞에서 자료를 꽂고 정리한다 */
  staff('a12',{x:-6.95,z:-3.7,yaw:-Math.PI/2,shelf:true,out:[[-6.45,-3.72],[-6.1,-3.75]]},{skin:SK[0],hair:HR[1],shirt:0x6FB7A8,style:'beret'});
})();
/* 대표: 홈페이지 첫 화면의 장민아 강사 모습(검은 웨이브 단발, 베이지 재킷, 흰 이너, 팔짱). 촬영 코너 스크린 앞 */
var me=actor(O.me,{x:4.4,z:-4.3,yaw:.22,out:[[3.1,-3.55],[2.2,-3.75]]},{shirt:0xD9C4A9,lapel:0xC9B193,pants:0xD2BC9F,hair:0x17151C,style:'wavy',blazer:1,scale:1.12,skin:0xFFDFC8},true);
var POI=[{out:[[-6.82,-1.2],[-6.1,-1.2]],look:[-7.45,-1.2]},{out:[[6.9,1.6],[2.2,1.15]],look:[7.55,1.85]}];

function visitOut(T){return T.home.loop?[T.pos.slice()]:T.home.out}
function setRoute(A,destOut,final){
  var pts=[],atHome=!A.home.loop&&Math.hypot(A.pos[0]-A.home.x,A.pos[1]-A.home.z)<.05;
  if(atHome)pts=A.home.out.map(function(c){return c.slice()});
  var from=pts.length?pts[pts.length-1]:A.pos,s1=loopS(from[0],from[1]);if(!pts.length)pts.push(loopP(s1));
  var join=destOut[destOut.length-1],s2=loopS(join[0],join[1]);
  pts=pts.concat(loopPath(s1,s2));
  for(var i=destOut.length-1;i>=0;i--)pts.push(destOut[i]);
  if(final)pts.push(final);
  A.path=pts;A.arrived=false;
}
function arrive(A,now){
  A.arrived=true;var ws=A.waiters;A.waiters=[];ws.forEach(function(f){f()});
  var T=A.goal;
  if(T&&T.p&&!T.boss){T.react=THANKS[Math.random()*THANKS.length|0];T.reactUntil=now+1500}
  if(A.errand){A.errandLeave=now+900;if(T&&T.p){A.chat=ASK[Math.random()*ASK.length|0];A.chatUntil=now+1300}}
}
O.pace=3;
O.there=function(a){return new Promise(function(res){
  var A=byModel.get(a),want=a.to?byModel.get(a.to):null;
  if(!A||!alive||!fl.classList.contains('live')||(A.goal===want&&A.arrived))return res();
  var done=false,f=function(){if(!done){done=true;res()}};A.waiters.push(f);setTimeout(f,6000)})};

/* ---------- 카메라: 좌우로 끌면 한 바퀴. 가만두면 천천히 돈다 ---------- */
/* zoom: 1이면 방 전체가 딱 들어오는 거리. 작을수록 가까이. 확대하면 보던 지점 쪽으로 다가간다 */
var HOME=.78,ZMIN=.32,ZMAX=1.4,view={az:HOME,pol:.98,dist:30,tAz:HOME,tPol:.98,zoom:1,tZoom:1,tx:0,tz:0};
var CENTER=new THREE.Vector3(0,.2,0),TARGET=CENTER.clone(),tmp=new THREE.Vector3(),ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),hit=new THREE.Vector3(),GROUND=new THREE.Plane(new THREE.Vector3(0,1,0),-.7);
var CORNERS=[];[-1,1].forEach(function(a){[-1,1].forEach(function(b){[0,1].forEach(function(c){CORNERS.push([a*(W/2+T+.4),c?2.3:-.55,b*(D/2+T+.4)])})})});
function fitDist(az,pol){
  var sp=Math.sin(pol),cp=Math.cos(pol),dx=sp*Math.sin(az),dy=cp,dz=sp*Math.cos(az);
  var rx=Math.cos(az),rz=-Math.sin(az),ux=-cp*Math.sin(az),uy=sp,uz=-cp*Math.cos(az);
  var tv=Math.tan(camera.fov*Math.PI/360),th=tv*camera.aspect,need=0;
  CORNERS.forEach(function(c){var x=c[0]-CENTER.x,y=c[1]-CENTER.y,z=c[2]-CENTER.z;
    var along=x*dx+y*dy+z*dz,r=Math.abs(x*rx+z*rz),u=Math.abs(x*ux+y*uy+z*uz);
    need=Math.max(need,along+r/th,along+u/tv)});
  return need*1.02;
}
var w=1,h=1;
function resize(){w=layer.clientWidth||1;h=layer.clientHeight||1;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();view.dist=fitDist(view.az,view.pol)*view.zoom}
new ResizeObserver(resize).observe(layer);resize();
var pts=new Map(),pinch=null,touched=false,lastTouch=-1e9;
function used(){lastTouch=performance.now();if(!touched){touched=true;tip.classList.add('gone')}}
function clampTarget(){ /* 멀리서는 가운데를 보고, 가까이 갈수록 방 안 어디든 볼 수 있다 */
  var k=Math.max(0,Math.min(1,(1-view.tZoom)/.45));
  view.tx=Math.max(-W/2*k,Math.min(W/2*k,view.tx));view.tz=Math.max(-D/2*k,Math.min(D/2*k,view.tz))}
function zoomBy(f,cx,cy){
  var z0=view.tZoom,z1=Math.max(ZMIN,Math.min(ZMAX,z0*f));if(z1===z0)return;
  if(cx!==undefined){var r=canvas.getBoundingClientRect();ndc.set((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height*2-1));ray.setFromCamera(ndc,camera);
    if(ray.ray.intersectPlane(GROUND,hit)){var q=z1/z0;view.tx=hit.x+(view.tx-hit.x)*q;view.tz=hit.z+(view.tz-hit.z)*q}}
  view.tZoom=z1;clampTarget();used();
}
function panBy(dx,dy){ /* 화면에서 끈 만큼 바닥을 민다 */
  var u=view.dist*Math.tan(camera.fov*Math.PI/360)*2/h,ca=Math.cos(view.az),sa=Math.sin(view.az),fy=dy/Math.max(.35,Math.cos(view.pol));
  view.tx-=(dx*ca+fy*sa)*u;view.tz-=(-dx*sa+fy*ca)*u;clampTarget()}
canvas.addEventListener('pointerdown',function(e){pts.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.pointerType,b:e.button,s:e.shiftKey});try{canvas.setPointerCapture(e.pointerId)}catch(_){}canvas.classList.add('drag');lastTouch=performance.now();
  if(pts.size===2){var v=Array.from(pts.values());pinch={d:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y),x:(v[0].x+v[1].x)/2,y:(v[0].y+v[1].y)/2}}});
canvas.addEventListener('pointermove',function(e){var p=pts.get(e.pointerId);if(!p)return;var dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;lastTouch=performance.now();
  if(pts.size===1){
    if(p.b===2||p.s){panBy(dx,dy);used()} /* 오른쪽 버튼이나 Shift로 끌면 화면 이동 */
    else{view.tAz-=dx*.007;if(p.t!=='touch')view.tPol=Math.min(1.3,Math.max(.45,view.tPol-dy*.004));if(Math.abs(dx)>2)used()}
  }else if(pts.size===2&&pinch){ /* 두 손가락: 벌리면 확대, 같이 밀면 화면 이동 */
    var v=Array.from(pts.values()),d=Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y),mx=(v[0].x+v[1].x)/2,my=(v[0].y+v[1].y)/2;
    if(pinch.d>0&&d>0)zoomBy(pinch.d/d,mx,my);panBy(mx-pinch.x,my-pinch.y);pinch={d:d,x:mx,y:my}}});
function up(e){pts.delete(e.pointerId);pinch=null;if(!pts.size)canvas.classList.remove('drag');lastTouch=performance.now()}
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
canvas.addEventListener('contextmenu',function(e){e.preventDefault()});
/* 휠은 페이지 스크롤이 먼저다. Ctrl(⌘)을 누르거나 트랙패드를 벌릴 때만 확대한다 */
var tipTimer=0;
canvas.addEventListener('wheel',function(e){
  if(e.ctrlKey||e.metaKey){e.preventDefault();zoomBy(Math.exp(e.deltaY*.012),e.clientX,e.clientY);return}
  tip.textContent='Ctrl + 휠, 또는 ＋/－로 확대';tip.classList.remove('gone');clearTimeout(tipTimer);tipTimer=setTimeout(function(){tip.classList.add('gone')},1800)},{passive:false});
canvas.addEventListener('dblclick',function(e){zoomBy(view.tZoom>.6?.55:1/view.tZoom,e.clientX,e.clientY)});
layer.querySelector('.zin').addEventListener('click',function(){zoomBy(.72)});
layer.querySelector('.zout').addEventListener('click',function(){zoomBy(1/.72)});
layer.querySelector('.home').addEventListener('click',function(){view.tAz=HOME+Math.round((view.tAz-HOME)/(Math.PI*2))*Math.PI*2;view.tPol=.98;view.tZoom=1;view.tx=view.tz=0;used()});
turnBtn.addEventListener('click',function(){view.tAz+=Math.PI/2;used()});

/* ---------- 매 프레임 ---------- */
var logEl=document.getElementById('log'),RUN=6.6,STROLL=2.4;
function has(e,c){return e.classList.contains(c)}
function lerpAng(a,b,k){var d=Math.atan2(Math.sin(b-a),Math.cos(b-a));return a+d*k}
function place(elm,x,y,z){
  tmp.set(x,y,z).project(camera);
  var out=tmp.z>1||Math.abs(tmp.x)>1.05||tmp.y>1.25||tmp.y<-1.05; /* 확대해서 화면 밖으로 나간 직원의 말풍선은 숨긴다 */
  elm.style.visibility=out?'hidden':'';if(out)return;
  var sx=(tmp.x*.5+.5)*w,sy=(-tmp.y*.5+.5)*h,half=elm.offsetWidth/2+4;
  sx=Math.max(half,Math.min(w-half,sx));sy=Math.max(elm.offsetHeight+6,sy);
  elm.style.transform='translate('+sx.toFixed(1)+'px,'+sy.toFixed(1)+'px) translate(-50%,-100%)';
}
/* 지금 일하는 직원: 진행 문구(#log)가 '<b>이름</b> 하는 일' 꼴일 때 그 직원이 그 일을 말한다 */
function nowJob(){var b=logEl.firstElementChild;if(!b||b.tagName!=='B'||has(b,'boss'))return null;return {nm:b.textContent,job:logEl.textContent.slice(b.textContent.length).trim()}}
function esc(s){return s.replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})}
function free(A,job){return !A.boss&&!A.a.to&&!(job&&job.nm===A.a.nm)&&!A.a.b}
function turnSoon(A,job){if(!job)return false;var i=O.Q.findIndex(function(q){return q.nm===job.nm}),j=O.Q.indexOf(A.a);return i>=0&&j>i&&j<=i+2}
var nextChat=0,nextErrand=1500;
function ambient(now,job){
  if(now>nextChat){nextChat=now+1500+Math.random()*700;
    var talking=actors.filter(function(A){return now<A.chatUntil}).length;
    var c=actors.filter(function(A){return free(A,job)&&!A.path.length&&A.goal===null&&now>A.chatUntil+2500&&now>A.reactUntil});
    if(talking<2&&c.length){var A=c[Math.random()*c.length|0],L=CHAT[A.a.id]||[];if(L.length){A.chat=L[Math.random()*L.length|0];A.chatUntil=now+2600}}}
  if(now>nextErrand){nextErrand=now+1300+Math.random()*900;
    var busy=actors.filter(function(A){return A.errand}).length;
    var c2=actors.filter(function(A){return free(A,job)&&!turnSoon(A,job)&&!A.errand&&!A.path.length&&A.goal===null});
    if(busy<3&&c2.length){var B=c2[Math.random()*c2.length|0];
      if(Math.random()<.6){var o=actors.filter(function(X){return X!==B&&!X.boss&&!X.path.length&&!X.errand&&X.goal===null&&!X.a.to});if(o.length)B.errand=o[Math.random()*o.length|0]}
      if(!B.errand){var free2=POI.filter(function(P){return !actors.some(function(X){return X.errand===P})});if(free2.length)B.errand=free2[Math.random()*free2.length|0]}B.errandLeave=0}}
}
function updateActor(A,t,dt,job,now){
  var a=A.a,p=A.p,e=a.el,boss=A.boss,H=A.home;
  var mine=!boss&&!!job&&job.nm===a.nm;
  /* 어디로 갈지: 이야기가 정한 상대가 먼저, 다음이 심부름, 없으면 제자리 */
  if(A.errand&&(a.to||mine||(A.errandLeave&&now>A.errandLeave)||(A.errand.p&&(A.errand.path.length||A.errand.goal!==null))))A.errand=null;
  var want=a.to?byModel.get(a.to)||null:A.errand;
  if(want!==A.goal){A.goal=want;
    if(want&&want.p){if(want.errand)want.errand=null;setRoute(A,visitOut(want))}
    else if(want)setRoute(A,want.out);
    else if(H.loop){A.path=[];A.s=loopS(A.pos[0],A.pos[1]);A.arrived=true}
    else setRoute(A,H.out,[H.x,H.z]);}
  /* 이동 */
  var ox=A.pos[0],oz=A.pos[1],moving=false,speed=RUN;
  if(A.path.length){var step=RUN*dt;moving=true;
    while(step>0&&A.path.length){var q=A.path[0],dx=q[0]-A.pos[0],dz=q[1]-A.pos[1],l=Math.hypot(dx,dz);
      if(l<=step){A.pos[0]=q[0];A.pos[1]=q[1];A.path.shift();step-=l}else{A.pos[0]+=dx/l*step;A.pos[1]+=dz/l*step;step=0}}
    if(!A.path.length&&!A.arrived)arrive(A,now);
  }else if(H.loop&&A.goal===null&&!actors.some(function(X){return X.goal===A})){A.s+=dt*STROLL;var lp=loopP(A.s);A.pos[0]=lp[0];A.pos[1]=lp[1];moving=true;speed=STROLL}
  var vx=A.pos[0]-ox,vz=A.pos[1]-oz;
  A.mv+=((moving?1:0)-A.mv)*(1-Math.pow(.0005,dt));
  var atHome=!H.loop&&!A.path.length&&A.goal===null&&Math.hypot(A.pos[0]-H.x,A.pos[1]-H.z)<.05;
  p.seat+=((atHome&&H.seated?1:0)-p.seat)*(1-Math.pow(.0002,dt));
  var yaw=p.yaw;
  if(moving&&Math.hypot(vx,vz)>1e-4)yaw=Math.atan2(vx,vz);
  else if(atHome)yaw=H.yaw||0;
  else if(A.goal){var gx=A.goal.p?A.goal.pos[0]:A.goal.look[0],gz=A.goal.p?A.goal.pos[1]:A.goal.look[1];yaw=Math.atan2(gx-A.pos[0],gz-A.pos[1])}
  p.yaw=lerpAng(p.yaw,yaw,1-Math.pow(.00002,dt));
  p.root.position.set(A.pos[0],0,A.pos[1]);p.root.rotation.y=p.yaw;
  /* 자세 */
  var s=p.seat,mv=A.mv*(1-s),run=speed===RUN?1:.45,f=speed===RUN?14:7,sw=Math.sin(t*f+p.ph);
  p.hip.position.y=.44+((H.seatH||.5)-.44)*s+Math.abs(Math.cos(t*f+p.ph))*.06*mv*run;
  p.hip.rotation.x=.22*mv*run;
  for(var i=0;i<2;i++){var sg=i?-1:1;p.thighs[i].rotation.x=-1.5708*s+sg*sw*.95*mv*run;p.knees[i].rotation.x=1.5708*s+Math.max(0,-sg*sw)*1.1*mv*run}
  var said=a.b?a.b.textContent:'',talking=!!said,carry=has(e,'carry'),asking=has(e,'asking'),act=has(e,'act');
  var holding=carry||(A.errand&&!A.errand.p&&moving);
  var ax=[0,0],az=[-.2,.2];
  if(mv>.3){ax=[-.5-sw*.8*run,-.5+sw*.8*run]}
  else if(s>.5&&H.desk){var ty=mine||has(e,'work')?1:.55;ax=[-1.05+Math.sin(t*12+p.ph)*.1*ty,-1.05+Math.cos(t*11+p.ph)*.1*ty]}
  else if(s>.5){ax=[-.75+Math.sin(t*3+p.ph)*.3,-.6+Math.cos(t*2.6+p.ph)*.3]}
  else if(boss&&!talking&&!act&&atHome){ax=[-1.02,-.92];az=[1.05,-1.05]} /* 팔짱 */
  else if(atHome&&H.shelf){ax=[-1.9+Math.sin(t*2.2)*.35,-1.3+Math.cos(t*1.7)*.3]} /* 책장에 자료를 꽂는다 */
  else if(A.goal&&!A.goal.p&&!moving){ax=[-1.2+Math.sin(t*6)*.12,-1.2+Math.cos(t*5)*.12]} /* 복합기·정수기를 쓴다 */
  else if(talking||mine||act||A.chat&&now<A.chatUntil){ax=[-.3,-1.15+Math.sin(t*5+p.ph)*.3];az=[-.2,.5]}
  if(holding&&!(s>.5)){ax=[-1.05,-1.05];az=[.28,-.28]}
  if(asking){ax[1]=-2.75+Math.sin(t*9)*.22;az[1]=.2}
  var ka=1-Math.pow(.00002,dt);
  for(var j=0;j<2;j++){p.ax[j]+=(ax[j]-p.ax[j])*ka;p.az[j]+=(az[j]-p.az[j])*ka;p.arms[j].rotation.x=p.ax[j];p.arms[j].rotation.z=p.az[j]}
  p.paper.visible=!!holding&&s<.5;if(A.lap)A.lap.visible=s>.6;p.mark.visible=has(e,'fixed');
  p.head.rotation.z=Math.sin(t*2.1+p.ph)*.045;p.head.rotation.x=s>.5&&H.desk?.1+Math.sin(t*1.3+p.ph)*.05:0;
  if(A.scr){A.glow+=((mine&&s>.5?1:0)-A.glow)*(1-Math.pow(.002,dt));A.scr.emissiveIntensity=.55+A.glow*(.7+.3*Math.sin(t*6))}
  /* 말풍선: 이야기 대사 > 지금 하는 일 > 받는 사람 대답 > 혼잣말 */
  var txt=said,cls='';
  if(!txt&&mine)txt=job.job;
  if(!txt&&now<A.reactUntil){txt=A.react;cls='chat'}
  if(!txt&&now<A.chatUntil&&!boss){txt=A.chat;cls='chat'}
  if(moving&&!said)txt=''; /* 뛰는 동안에는 말풍선을 달고 다니지 않는다 */
  if(txt!==A.txt||(txt&&cls!==A.cls)){A.txt=txt;
    if(txt){A.cls=cls;A.say.className='say'+(boss?' boss':'')+(cls?' '+cls:'')+' on';
      A.say.innerHTML=(boss||cls?'':'<b style="color:'+a.c+'">'+esc(a.nm)+' '+esc(a.rl)+'</b>')+esc(txt)}
    else A.say.classList.remove('on')} /* 사라질 때는 글을 둔 채 흐려진다 */
  /* 말풍선 높이는 고개 까딱임을 따라가지 않게 고정한다 */
  if(txt)place(A.say,A.pos[0],(.44+((H.seatH||.5)-.44)*s+1.32)*p.scale,A.pos[1]);
}
var last=0,beat=0,loopId=0;
function frame(now){loop(loopId,now)}
/* 그리기 고리가 어떤 이유로든 끊기면(탭이 얼었다 깨어나는 경우 등) 1초 안에 다시 건다 */
setInterval(function(){if(alive&&!document.hidden&&performance.now()-beat>1200){var id=++loopId;requestAnimationFrame(function(n){loop(id,n)})}},1000);
function loop(id,now){
  if(!alive||id!==loopId)return;requestAnimationFrame(function(n){loop(id,n)});beat=performance.now();
  if(document.hidden||!fl.classList.contains('live')){last=0;actors.forEach(function(A){var ws=A.waiters;A.waiters=[];ws.forEach(function(f){f()})});return}
  try{draw(now)}catch(e){console.error(e)}
}
function draw(now){
  var t=now/1000,dt=Math.min(.05,last?t-last:.016);last=t;
  if(!pts.size&&now-lastTouch>2500&&view.tZoom>.95)view.tAz+=dt*.09; /* 확대해서 보는 동안은 저절로 돌지 않는다 */
  var k=1-Math.pow(.002,dt);view.az+=(view.tAz-view.az)*k;view.pol+=(view.tPol-view.pol)*k;
  view.zoom+=(view.tZoom-view.zoom)*k;TARGET.x+=(view.tx-TARGET.x)*k;TARGET.z+=(view.tz-TARGET.z)*k;
  view.dist+=(fitDist(view.az,view.pol)*view.zoom-view.dist)*(1-Math.pow(.01,dt));
  var sp=Math.sin(view.pol),az=view.az;
  camera.position.set(TARGET.x+view.dist*sp*Math.sin(az),TARGET.y+view.dist*Math.cos(view.pol),TARGET.z+view.dist*sp*Math.cos(az));
  camera.lookAt(TARGET);camera.updateMatrixWorld();
  var vx=Math.sin(az),vz=Math.cos(az);
  for(var key in walls){var wl=walls[key],tg=(wl.n[0]*vx+wl.n[1]*vz)>.16?.065:1;wl.s+=(tg-wl.s)*(1-Math.pow(.0008,dt));wl.group.scale.y=wl.s;wl.deco.visible=wl.s>.55}
  var job=nowJob();ambient(now,job);
  for(var i=0;i<actors.length;i++)updateActor(actors[i],t,dt,job,now);
  renderer.render(scene,camera);
}
canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();teardown()});
requestAnimationFrame(frame);
}
})();
