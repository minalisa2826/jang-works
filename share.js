/* 상단 메뉴 "공유": 카카오톡 공유 창을 연다. 두 페이지가 함께 쓴다.
   보내는 제목·설명·그림은 각 페이지의 og 태그를 그대로 쓴다. */
(()=>{
const KEY='eb625983bd20c1fcf8dd694e36dbf78b';/* 카카오 디벨로퍼스 > 앱 > 플랫폼 키 > JavaScript 키 */
const SDK='https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js',SRI='sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj';
const b=document.getElementById('share'),nav=b.closest('nav'),og=n=>document.querySelector(`meta[property="og:${n}"]`).content;
let got;
const load=()=>got||=new Promise((ok,no)=>{if(!KEY)return no();const s=document.createElement('script');
 s.src=SDK;s.integrity=SRI;s.crossOrigin='anonymous';s.onerror=()=>{got=null;s.remove();no()};
 s.onload=()=>{try{Kakao.isInitialized()||Kakao.init(KEY);ok()}catch(e){no(e)}};document.head.append(s)});
/* 메뉴가 보일 때 미리 받아 두어 누르자마자 열리게 한다 */
const warm=()=>load().catch(()=>{});
if(nav.classList.contains('in'))addEventListener('load',warm);
else{const m=new MutationObserver(()=>{if(nav.classList.contains('in')){m.disconnect();warm()}});m.observe(nav,{attributes:true,attributeFilter:['class']})}
/* 카카오를 쓸 수 없을 때는 주소를 복사해 준다 */
let t;const copy=async()=>{let ok=true;try{await navigator.clipboard.writeText(og('url'))}catch{ok=false}
 if(!ok)return prompt('이 주소를 복사해 주세요',og('url'));
 clearTimeout(t);b.textContent='복사됨';t=setTimeout(()=>b.textContent='공유',2000)};
b.onclick=async()=>{const url=og('url'),link={mobileWebUrl:url,webUrl:url};
 try{await load();Kakao.Share.sendDefault({objectType:'feed',content:{title:og('title'),description:og('description'),imageUrl:og('image'),imageWidth:+og('image:width'),imageHeight:+og('image:height'),link},buttons:[{title:'홈페이지 보기',link}]})}catch{copy()}};
})();
