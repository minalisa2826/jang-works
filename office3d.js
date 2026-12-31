/* AI 직원 섹션의 360도 3D 오피스.
   index.html의 평면 사무실이 이야기(누가 어디에 있고 무슨 말을 하는지)를 그대로 진행하고,
   이 파일은 그 상태(window.JW_OFFICE)를 매 프레임 읽어 3D로 그리기만 한다.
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
function teardown(){alive=false;fl.classList.remove('is3d');if(layer)layer.remove();if(window.JW_OFFICE)window.JW_OFFICE.pace=1}

function init(){
var O=window.JW_OFFICE,THREE=window.THREE;if(!O||!THREE)return;
var COARSE=matchMedia('(pointer:coarse)').matches;
var phone=matchMedia('(max-width:599px)');

layer=document.createElement('div');layer.className='o3d';
layer.innerHTML='<canvas></canvas><div class="ov"></div><span class="tip">좌우로 끌면 사무실이 돌아요</span><button type="button" class="turn" tabindex="-1">↻ 90°</button>';
var canvas=layer.firstChild,ov=layer.children[1],tip=layer.children[2],turnBtn=layer.children[3];
var renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,COARSE?1.5:2));
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.shadowMap.enabled=!COARSE;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
fl.appendChild(layer);fl.classList.add('is3d');alive=true;O.pace=.55;

var scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,2,.5,300);

/* ---------- 재료와 도형 ---------- */
var NAVY=0x001941,SKY=0x35B5DC,WOOD=0xD9B48A,WHITE=0xFFFFFF,INK=0x15161C;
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

/* ---------- 방. 평면 사무실의 가로 0~100, 세로 0~100을 그대로 옮긴다 ---------- */
var W=19,D=9.5,H=3,T=.28;
function PX(x){return (x/100-.5)*W}
function PZ(y){return (y/100-.5)*D}

scene.add(new THREE.HemisphereLight(0xffffff,0xdfe7f5,.8));
var sun=new THREE.DirectionalLight(0xfff3dc,.8);sun.position.set(8,18,9);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);var sc=sun.shadow.camera;sc.left=-14;sc.right=14;sc.top=12;sc.bottom=-12;sc.near=1;sc.far=50;
sun.shadow.bias=-.0005;sun.shadow.normalBias=.03;sun.shadow.radius=3;scene.add(sun);

rbox(W+2*T+.8,.5,D+2*T+.8,.22,M(0x17396F),0,-.31,0);
rbox(W+2*T+.26,.08,D+2*T+.26,.03,M(SKY),0,-.04,0);
var planks=tex(1024,512,function(g,w,h){
  g.fillStyle='#EBD3B4';g.fillRect(0,0,w,h);var rows=9,rh=h/rows;
  for(var r=0;r<rows;r++){var x=-(r%2)*90-rnd()*60;
    while(x<w){var len=150+rnd()*110,t=rnd();g.fillStyle=t<.33?'#EDD7BA':t<.66?'#E6CBA8':'#F0DCC2';g.fillRect(x,r*rh,len,rh);
      g.fillStyle='rgba(120,84,40,.18)';g.fillRect(x+len-2,r*rh,2,rh);x+=len}
    g.fillStyle='rgba(120,84,40,.2)';g.fillRect(0,r*rh,w,2)}
});
var floorM=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshStandardMaterial({map:planks,roughness:.9}));
floorM.rotation.x=-Math.PI/2;floorM.position.y=.002;floorM.receiveShadow=true;scene.add(floorM);

/* 벽: 카메라가 바깥쪽에 오면 내려간다 */
var walls={};
(function(){
  var wm=M(0xF4F7FB),cap=M(0xDDE5F0);
  var def={N:{n:[0,-1],s:[W+2*T,H,T],p:[0,H/2,-D/2-T/2]},S:{n:[0,1],s:[W+2*T,H,T],p:[0,H/2,D/2+T/2]},
           W:{n:[-1,0],s:[T,H,D],p:[-W/2-T/2,H/2,0]},E:{n:[1,0],s:[T,H,D],p:[W/2+T/2,H/2,0]}};
  for(var k in def){var d=def[k],g=new THREE.Group(),deco=new THREE.Group();
    var m=box(d.s[0],d.s[1],d.s[2],wm,d.p[0],d.p[1],d.p[2],g,false);m.receiveShadow=true;
    box(d.s[0]+.04,.1,d.s[2]+.04,cap,d.p[0],H+.05,d.p[2],g,false);
    g.add(deco);scene.add(g);walls[k]={group:g,deco:deco,n:d.n,s:1}}
})();
function onWall(side,item,u,y){var o=.02;
  if(side==='N')item.position.set(u,y,-D/2+o);
  if(side==='S'){item.position.set(u,y,D/2-o);item.rotation.y=Math.PI}
  if(side==='W'){item.position.set(-W/2+o,y,u);item.rotation.y=Math.PI/2}
  if(side==='E'){item.position.set(W/2-o,y,u);item.rotation.y=-Math.PI/2}
  walls[side].deco.add(item);return item}
function windowItem(w,h){var g=new THREE.Group();
  box(w+.2,h+.2,.1,M(WHITE),0,0,.05,g,false);
  panel(w,h,tex(256,192,function(c,cw,ch){var gr=c.createLinearGradient(0,0,0,ch);gr.addColorStop(0,'#BFE3FF');gr.addColorStop(1,'#EAF6FF');c.fillStyle=gr;c.fillRect(0,0,cw,ch);
    c.fillStyle='rgba(255,255,255,.9)';[[60,60,26],[92,66,20],[180,110,22],[206,116,16]].forEach(function(p){c.beginPath();c.arc(p[0],p[1],p[2],0,7);c.fill()})}),g,0,0,.105);
  box(.06,h,.04,M(WHITE),0,0,.12,g,false);box(w,.06,.04,M(WHITE),0,0,.12,g,false);return g}
function frameItem(bg,fg){var g=new THREE.Group();box(.82,1.02,.06,M(NAVY),0,0,.03,g,false);
  panel(.7,.9,tex(112,144,function(c,w,h){c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.beginPath();c.arc(w*.5,h*.4,w*.24,0,7);c.fill();c.fillRect(w*.2,h*.72,w*.6,h*.06);c.fillRect(w*.3,h*.83,w*.4,h*.05)}),g,0,0,.065);return g}
(function(){
  var sign=new THREE.Group();box(4.4,1,.08,M(NAVY),0,0,.04,sign,false);
  panel(4.2,.8,tex(840,160,function(c,w,h){c.fillStyle='#001941';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='900 92px '+FONT;c.textAlign='center';c.textBaseline='middle';c.fillText('JANGWORKS',w/2,h/2+4);c.fillStyle='#35B5DC';c.fillRect(w/2-60,h-22,120,6)}),sign,0,0,.085);
  onWall('N',sign,0,2.15);
  [-7.2,-4.5,4.5,7.2].forEach(function(u){onWall('N',windowItem(1.8,1.4),u,1.95)});
  onWall('W',frameItem('#F1F4F9','#35B5DC'),-1.2,2);onWall('W',frameItem('#001941','#F1F4F9'),-.1,2);onWall('W',frameItem('#D5EFF8','#001941'),1,2);
  var door=new THREE.Group();box(1.5,2.4,.08,M(WHITE),0,0,.04,door,false);box(1.26,2.2,.06,M(NAVY),0,-.04,.08,door,false);
  box(.5,.7,.02,M(0xBFE3FF,{emissive:0x9cc8ee,emissiveIntensity:.25}),0,.45,.115,door,false);sph(.07,M(SKY),.45,-.15,.14,door).castShadow=false;
  onWall('E',door,-1.1,1.2);
  var clock=new THREE.Group();var f=cyl(.36,.36,.06,M(WHITE),0,0,.03,clock,28);f.rotation.x=Math.PI/2;f.castShadow=false;
  add(new THREE.Mesh(new THREE.TorusGeometry(.36,.04,10,32),M(NAVY)),0,0,.06,clock,false);box(.04,.22,.02,M(NAVY),0,.09,.07,clock,false);box(.16,.035,.02,M(SKY),.07,0,.07,clock,false);
  onWall('S',clock,6.5,2.2);onWall('S',frameItem('#F1F4F9','#001941'),-6.6,2);onWall('S',frameItem('#35B5DC','#fff'),-5.5,2);
})();
function plant(x,z,s){var g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s||1);scene.add(g);
  cyl(.26,.2,.4,M(0xFDFDFE),0,.2,0,g);cyl(.27,.27,.06,M(SKY),0,.4,0,g);
  var a=M(0x3FA37A),b=M(0x2F8A66);sph(.34,a,0,.78,0,g);sph(.26,b,.2,.62,.1,g);sph(.25,a,-.2,.66,-.08,g);sph(.22,b,.02,1.05,.05,g)}
plant(-W/2+.6,-D/2+.6,1.1);plant(W/2-.6,-D/2+.6,1.1);plant(-W/2+.6,D/2-.55,1);plant(W/2-.6,D/2-.55,1);plant(PX(50)+3.4,PZ(20),.85);plant(PX(50)-3.4,PZ(20),.85);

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
  if(st==='wavy'){ /* 대표: 옆가르마에 끝이 살짝 뻗는 검은 웨이브 단발 */
    var bk=sph(.46,hair,0,-.06,-.08,head);bk.scale.set(1.06,.98,.84);
    [-1,1].forEach(function(sx){sph(.19,hair,sx*.36,-.08,.02,head);sph(.165,hair,sx*.4,-.27,.0,head);sph(.12,hair,sx*.46,-.4,.03,head)});
    var fr=sph(.22,hair,-.15,.27,.25,head);fr.scale.set(1.25,.5,.7);fr.rotation.z=.35;
    var fr2=sph(.16,hair,.2,.3,.24,head);fr2.scale.set(1,.45,.7);fr2.rotation.z=-.4;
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
var LOOKS={a1:{style:'long',hair:0x2A2230},a3:{style:'bob',hair:0x5A3A28},a4:{style:'bun',hair:0x1B1E2E},a9:{style:'long',hair:0x3B2A22,glasses:1},
 a5:{style:'curly',hair:0x2A2230,glasses:1},a6:{style:'beret',hair:0x5A3A28},a7:{style:'curly',hair:0x8B5A2B},a8:{style:'pigtails',hair:0x1B1E2E},
 a11:{style:'bob',hair:0x2A2230},a10:{style:'spiky',hair:0x1B1E2E,glasses:1},a12:{style:'curly',hair:0x3B2A22,glasses:1},a0:{style:'short',hair:0x1B1E2E,glasses:1}};

/* 책상: 모니터 화면색이 일하는 중(하늘색)·끝남(흰색)을 알린다 */
function makeDesk(a){
  var g=new THREE.Group();g.position.set(PX(a.hx),0,PZ(a.hy)-.72);scene.add(g);
  rbox(1.5,.08,.74,.035,M(WHITE),0,.74,0,g);
  [[-.66,-.29],[.66,-.29],[-.66,.29],[.66,.29]].forEach(function(p){cyl(.035,.035,.7,M(WOOD),p[0],.35,p[1],g,8)});
  cyl(.12,.14,.03,M(NAVY),0,.795,-.16,g);cyl(.025,.025,.2,M(NAVY),0,.89,-.16,g,8);
  rbox(.76,.46,.05,.02,M(NAVY),0,1.15,-.16,g);
  var scr=new THREE.MeshStandardMaterial({roughness:.6});scr.color.setHex(0xC9D3E3).convertSRGBToLinear();scr.emissive.setHex(0x35B5DC).convertSRGBToLinear();scr.emissiveIntensity=0;
  box(.68,.38,.01,scr,0,1.15,-.13,g,false);
  rbox(.44,.025,.15,.01,M(0xE6E9F2),0,.795,.16,g).castShadow=false;
  cyl(.05,.045,.1,M(a.c),.55,.83,.18,g,12).castShadow=false;
  var ch=new THREE.Group();ch.position.set(0,0,.72);g.add(ch);
  cyl(.24,.26,.04,M(0x3A4160),0,.03,0,ch);cyl(.04,.04,.4,M(0x3A4160),0,.24,0,ch,8);
  rbox(.52,.1,.5,.05,M(a.c),0,.46,0,ch);rbox(.5,.5,.1,.05,M(a.c),0,.8,.24,ch);
  var ring=add(new THREE.Mesh(new THREE.RingGeometry(.78,.9,40),new THREE.MeshBasicMaterial({color:0x35B5DC,transparent:true,opacity:0})),0,.03,.72,g,false);ring.rotation.x=-Math.PI/2;
  return {g:g,scr:scr,ring:ring,glow:0};
}
function el(cls){var e=document.createElement('div');e.className=cls;ov.appendChild(e);return e}
var actors=[];
O.Q.forEach(function(a,i){
  var L=LOOKS[a.id]||{},c=parseInt(a.c.slice(1),16);
  var p=makePerson({shirt:c,style:L.style,hair:L.hair,glasses:L.glasses});
  var tag=el('tag');tag.innerHTML='<i style="background:'+a.c+'">'+(i+1)+'</i><b>'+a.nm+'</b><span> '+a.rl+'</span>';
  actors.push({a:a,p:p,desk:makeDesk(a),tag:tag,say:el('say'),out:el('out'),home:[PX(a.hx),PZ(a.hy)],txt:'',otxt:''});
});
/* 대표: 홈페이지 첫 화면의 장민아 강사 모습(검은 웨이브 단발, 베이지 재킷, 흰 이너, 팔짱) */
var meP=makePerson({shirt:0xD9C4A9,lapel:0xC9B193,pants:0xD2BC9F,hair:0x17151C,style:'wavy',blazer:1,scale:1.14,skin:0xFFDFC8});
var meTag=el('tag boss');meTag.innerHTML='<b>장민아</b><span> 대표</span>';
var me={a:O.me,p:meP,tag:meTag,say:el('say boss'),boss:true,home:[PX(50),PZ(11)],txt:''};
actors.push(me);
(function(){ /* 대표 책상과 러그 */
  var x=PX(50),z=PZ(21);
  var r=rbox(5.2,.035,2.5,.3,M(0x35B5DC),x,.02,PZ(16));r.castShadow=false;var r2=rbox(4.7,.04,2,.2,M(0xF4FAFD),x,.022,PZ(16));r2.castShadow=false;
  rbox(3,.1,.95,.05,M(NAVY),x,.78,z);rbox(2.7,.72,.1,.04,M(0x0D2A5C),x,.38,z+.36);
  [[-1.35,-.36],[1.35,-.36]].forEach(function(p){cyl(.05,.05,.74,M(NAVY),x+p[0],.37,z+p[1],null,8)});
  rbox(.62,.03,.42,.015,M(0xDDE5F0),x-.7,.845,z-.05).rotation.y=.15;
  cyl(.06,.055,.12,M(SKY),x+.9,.89,z-.1,null,12).castShadow=false;
  box(.5,.02,.36,M(WHITE),x+.2,.84,z,null,false).rotation.y=-.2;
})();
/* 오가는 문서 */
var sheetPool=[];
function sheetMesh(){var g=new THREE.Group();box(.34,.02,.42,M(WHITE),0,0,0,g);box(.22,.022,.03,M(0x9FB0CA),0,.002,-.1,g,false);box(.22,.022,.03,M(0x9FB0CA),0,.002,0,g,false);
  var m=box(.26,.024,.035,M(0xE5372B),0,.003,.1,g,false);m.rotation.y=.25;g.userData.mark=m;scene.add(g);return g}

/* ---------- 카메라 ---------- */
var view={az:.4,pol:1.06,dist:30,tAz:.4,tPol:1.06};
function homeAz(){return phone.matches?1.3:.4}
view.az=view.tAz=homeAz();
var TARGET=new THREE.Vector3(0,.3,0),tmp=new THREE.Vector3();
var CORNERS=[];[-1,1].forEach(function(a){[-1,1].forEach(function(b){[0,1].forEach(function(c){CORNERS.push([a*(W/2+T+.3),c?2.1:-.5,b*(D/2+T+.3)])})})});
function fitDist(az,pol){
  var sp=Math.sin(pol),cp=Math.cos(pol),dx=sp*Math.sin(az),dy=cp,dz=sp*Math.cos(az); /* 카메라가 놓이는 방향 */
  var rx=Math.cos(az),rz=-Math.sin(az); /* 화면 오른쪽 */
  var ux=-cp*Math.sin(az),uy=sp,uz=-cp*Math.cos(az); /* 화면 위쪽 */
  var tv=Math.tan(camera.fov*Math.PI/360),th=tv*camera.aspect,need=0;
  CORNERS.forEach(function(c){var x=c[0]-TARGET.x,y=c[1]-TARGET.y,z=c[2]-TARGET.z;
    var along=x*dx+y*dy+z*dz,r=Math.abs(x*rx+z*rz),u=Math.abs(x*ux+y*uy+z*uz);
    need=Math.max(need,along+r/th,along+u/tv)});
  return need*1.01;
}
var w=1,h=1;
function resize(){w=layer.clientWidth||1;h=layer.clientHeight||1;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();view.dist=fitDist(view.az,view.pol)}
new ResizeObserver(resize).observe(layer);resize();
phone.addEventListener&&phone.addEventListener('change',function(){view.tAz=homeAz()});
var drag=null,touched=false;
canvas.addEventListener('pointerdown',function(e){drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.pointerType};try{canvas.setPointerCapture(e.pointerId)}catch(_){}canvas.classList.add('drag')});
canvas.addEventListener('pointermove',function(e){if(!drag||drag.id!==e.pointerId)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  view.tAz-=dx*.007;if(drag.t!=='touch')view.tPol=Math.min(1.3,Math.max(.5,view.tPol-dy*.004));
  if(!touched&&Math.abs(dx)>2){touched=true;tip.classList.add('gone')}});
function up(){drag=null;canvas.classList.remove('drag')}
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
turnBtn.addEventListener('click',function(){view.tAz+=Math.PI/2;touched=true;tip.classList.add('gone')});

/* ---------- 매 프레임: 평면 사무실의 상태를 읽어 옮긴다 ---------- */
function lerpAng(a,b,k){var d=Math.atan2(Math.sin(b-a),Math.cos(b-a));return a+d*k}
function has(e,c){return e.classList.contains(c)}
function place(elm,x,y,z,dy,anchor){
  tmp.set(x,y,z).project(camera);
  if(tmp.z>1){elm.style.display='none';return}
  elm.style.display='';
  var sx=(tmp.x*.5+.5)*w,sy=(-tmp.y*.5+.5)*h+(dy||0);
  if(anchor==='clamp'){var half=elm.offsetWidth/2+4;sx=Math.max(half,Math.min(w-half,sx));sy=Math.max(elm.offsetHeight+4,sy)}
  elm.style.transform='translate('+sx.toFixed(1)+'px,'+sy.toFixed(1)+'px) translate(-50%,'+(anchor==='below'?'0':'-100%')+')';
}
function updateActor(A,t,dt){
  var a=A.a,p=A.p,e=a.el,tx=PX(a.x),tz=PZ(a.y);
  if(p.px===null){p.px=tx;p.pz=tz}
  var k=1-Math.pow(.00002,dt),ox=p.px,oz=p.pz;
  p.px+=(tx-p.px)*k;p.pz+=(tz-p.pz)*k;
  var vx=p.px-ox,vz=p.pz-oz,sp=Math.hypot(vx,vz)/Math.max(dt,.001);
  p.moving+=((sp>.35?1:0)-p.moving)*(1-Math.pow(.001,dt));
  var atHome=Math.hypot(tx-A.home[0],tz-A.home[1])<.12&&!has(e,'walk');
  var seated=atHome&&!A.boss;
  p.seat+=((seated?1:0)-p.seat)*(1-Math.pow(.0005,dt));
  /* 바라보는 쪽 */
  var want=p.yaw;
  if(sp>.35)want=Math.atan2(vx,vz);
  else if(seated)want=Math.PI;
  else if(A.boss&&atHome)want=0;
  else{ /* 서 있을 때는 가장 가까운 사람을 본다 */
    var best=1e9,bx=0,bz=0;actors.forEach(function(B){if(B===A)return;var d=Math.hypot(B.p.px-p.px,B.p.pz-p.pz);if(d<best){best=d;bx=B.p.px;bz=B.p.pz}});
    if(best<4.2)want=Math.atan2(bx-p.px,bz-p.pz);
  }
  p.yaw=lerpAng(p.yaw,want,1-Math.pow(.0008,dt));
  p.root.position.set(p.px,0,p.pz);p.root.rotation.y=p.yaw;
  /* 자세 */
  var s=p.seat,mv=p.moving*(1-s),sw=Math.sin(t*9+p.ph);
  p.hip.position.y=.44+.06*s+Math.abs(Math.cos(t*9+p.ph))*.035*mv;
  for(var i=0;i<2;i++){var sg=i?-1:1;p.thighs[i].rotation.x=-1.5708*s+sg*sw*.6*mv;p.knees[i].rotation.x=1.5708*s+Math.max(0,-sg*sw)*.5*mv}
  var carry=has(e,'carry'),work=has(e,'work'),asking=has(e,'asking'),act=has(e,'act');
  var ax=[0,0],az=[-.2,.2];
  if(mv>.3){ax=[-sw*.55,sw*.55]}
  if(work&&s>.5){ax=[-1.05+Math.sin(t*12+p.ph)*.09,-1.05+Math.cos(t*11+p.ph)*.09]}
  if(A.boss&&!act&&!carry&&mv<.3){ax=[-1.02,-.92];az=[1.05,-1.05]} /* 팔짱 */
  if(act&&mv<.3){ax=[-.2,-1.15+Math.sin(t*4)*.25];az=[-.2,.55]}
  if(carry){ax=[-1.05,-1.05];az=[.28,-.28]}
  if(asking){ax[1]=-2.75+Math.sin(t*9)*.22;az[1]=.2}
  var ka=1-Math.pow(.00005,dt);
  for(var j=0;j<2;j++){p.ax[j]+=(ax[j]-p.ax[j])*ka;p.az[j]+=(az[j]-p.az[j])*ka;p.arms[j].rotation.x=p.ax[j];p.arms[j].rotation.z=p.az[j]}
  p.paper.visible=carry;p.mark.visible=has(e,'fixed');
  p.head.rotation.z=Math.sin(t*2.1+p.ph)*.04;p.head.rotation.x=work&&s>.5?.12:0;
  /* 이름표와 말풍선 */
  var top=(p.hip.position.y+1.24)*p.scale;
  place(A.tag,p.px,0,p.pz,6,'below');
  var txt=a.b?a.b.textContent:'';
  if(txt!==A.txt){A.txt=txt;A.say.textContent=txt;A.say.classList.toggle('on',!!txt);A.say.classList.toggle('ask',!!(a.b&&has(a.b,'ask')))}
  if(txt)place(A.say,p.px,top+.12,p.pz,0,'clamp');
  /* 책상 */
  if(A.desk){
    var dk=a.desk,now=has(dk,'now'),done=has(dk,'done'),m=dk.querySelector('b'),ot=(now||done)&&m?m.textContent:'';
    A.desk.glow+=((now?1:0)-A.desk.glow)*(1-Math.pow(.002,dt));
    A.desk.scr.emissiveIntensity=A.desk.glow*(.75+.25*Math.sin(t*6))+(done?.0:0);
    A.desk.scr.color.setHex(done?0xFFFFFF:0xC9D3E3);
    A.desk.ring.material.opacity=A.desk.glow*.85;
    var key=(now?'n':done?'d':'')+ot;
    if(key!==A.otxt){A.otxt=key;A.out.textContent=ot?(done?'✓ ':'')+ot:'';A.out.className='out'+(ot?' on':'')+(now?' now':'')}
    if(ot)place(A.out,A.desk.g.position.x,1.55,A.desk.g.position.z-.16,0);
  }
}
function updateSheets(){
  var live=O.sheets.filter(function(s){return s.el.isConnected});
  if(live.length!==O.sheets.length){O.sheets.length=0;live.forEach(function(s){O.sheets.push(s)})}
  for(var i=0;i<Math.max(live.length,sheetPool.length);i++){
    if(!sheetPool[i])sheetPool[i]=sheetMesh();
    var g=sheetPool[i],s=live[i];g.visible=!!s;if(!s)continue;
    g.position.set(PX(s.x),1.35,PZ(s.y));g.rotation.y=.3;g.rotation.x=.25;
    g.userData.mark.visible=s.el.classList.contains('marked');
  }
}
var last=0,sway=0;
function frame(now){
  if(!alive)return;requestAnimationFrame(frame);
  if(document.hidden||!fl.classList.contains('live')){last=0;return}
  var t=now/1000,dt=Math.min(.05,last?t-last:.016);last=t;
  var k=1-Math.pow(.002,dt);
  view.az+=(view.tAz-view.az)*k;view.pol+=(view.tPol-view.pol)*k;
  sway=drag?sway:Math.sin(t*.28)*.07;
  var az=view.az+sway,want=fitDist(az,view.pol);view.dist+=(want-view.dist)*(1-Math.pow(.01,dt));
  var sp=Math.sin(view.pol);
  camera.position.set(TARGET.x+view.dist*sp*Math.sin(az),TARGET.y+view.dist*Math.cos(view.pol),TARGET.z+view.dist*sp*Math.cos(az));
  camera.lookAt(TARGET);camera.updateMatrixWorld();
  var vx=Math.sin(az),vz=Math.cos(az);
  for(var key in walls){var wl=walls[key],tg=(wl.n[0]*vx+wl.n[1]*vz)>.16?.07:1;wl.s+=(tg-wl.s)*(1-Math.pow(.0008,dt));wl.group.scale.y=wl.s;wl.deco.visible=wl.s>.55}
  for(var i=0;i<actors.length;i++)updateActor(actors[i],t,dt);
  updateSheets();
  renderer.render(scene,camera);
}
canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();teardown()});
requestAnimationFrame(frame);
}
})();
