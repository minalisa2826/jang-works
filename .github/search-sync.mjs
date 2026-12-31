// Public repository: report operational checks only. Do not log API bodies or tokens.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { syncNaver } from './naver-sync.mjs';
const site = 'https://jang-works.vercel.app/';
const sitemap = site + 'sitemap.xml';
const paths = ['index.html','ax-training/index.html','education-cases/index.html'];
const pages = paths.map(path => site + path.replace('index.html',''));
const key = '24961b29af060e5746f2692eaa01aad3';
const event=process.env.GITHUB_EVENT_NAME;
const normalize = str => str.replaceAll('\r\n','\n');

async function request(url,opts={}) {
  return fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(12000)});
}
async function verify(path) {
  const url = site + path.replace('index.html','') + '?jw_check=1';
  const expected = normalize(readFileSync(path,'utf8'));
  for(let trial=0;trial<12;trial++) {
    try {
      const r = await request(url);
      if (r.ok && normalize(await r.text())===expected) {
        if(paths.includes(path) && (/noindex/i.test(r.headers.get('x-robots-tag')||'') ||
           /<meta[^>]+name=["'](?:robots|googlebot|yeti)["'][^>]*noindex/i.test(expected) ||
           !expected.includes('rel="canonical" href="'+url.split('?')[0]+'"'))) break;
        if(path==='sitemap.xml' && !pages.every(p=>expected.includes('<loc>'+p+'</loc>'))) break;
        if(path==='robots.txt' && !expected.includes('Sitemap: '+sitemap)) break;
        return;
      }
    } catch { /* Deployment may still be in progress. */ }
    if (event!=='push') break;
    await delay(7000);
  }
  throw new Error('Live deployment check failed for '+path);
}

async function naver() {
  const proof='naver624c8d91fb6777ea182586284459fb56.html';
  await Promise.all([...paths,'robots.txt','sitemap.xml',key+'.txt',proof].map(verify));
  // Monitor the two issues previously reported by Search Advisor.
  const icon=await request(site+'favicon.ico?jw_check=1');
  if(!icon.ok || !icon.headers.get('content-type')?.startsWith('image/') ||
     !Buffer.from(await icon.arrayBuffer()).equals(readFileSync('favicon.ico')))
    throw new Error('Naver check: favicon unavailable or outdated');
  for(const path of paths) {
    const images=readFileSync(path,'utf8').match(/<img\b[^>]*>/gi) || [];
    if(!images.length || images.some(tag=>!(/\salt\s*=\s*(["'])(.*?)\1/i.exec(tag)?.[2].trim()) &&
        !/\s(?:aria-hidden=["']true["']|role=["'](?:none|presentation)["'])/i.test(tag)))
      throw new Error('Naver check: review image descriptions in '+path);
    console.log('Image descriptions checked',path,images.length);
  }
  console.log('Live favicon verified',icon.status);
  if(readFileSync(proof,'utf8').trim()!=='naver-site-verification: '+proof) throw new Error('Naver ownership file mismatch');
  if(readFileSync(key+'.txt','utf8').trim()!==key) throw new Error('IndexNow verification mismatch');
  const rules=readFileSync('robots.txt','utf8').replace(/#.*$/gm,'').trim();
  if(!/^User-agent:\s*\*\s+Allow:\s*\/\s+Sitemap:\s*https:\/\/jang-works\.vercel\.app\/sitemap\.xml$/i.test(rules))
    throw new Error('Changed robots policy: review Naver crawler access');
  console.log('Naver checks passed: ownership file, IndexNow key, robots, sitemap, home, AX and education case canonicals.');
  await syncNaver({request,paths,pages,key});
}

async function google() {
  const token=process.env.GSC_ACCESS_TOKEN;
  if(!token) throw new Error('No short-lived Google credential');
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const api='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(site);
  const mapApi=api+'/sitemaps/'+encodeURIComponent(sitemap);
  const check=await request(api,{headers});
  if(!check.ok) throw new Error('Search Console property access HTTP '+check.status);
  const {permissionLevel}=await check.json();
  console.log('Google site permission',permissionLevel);
  if(permissionLevel==='siteUnverifiedUser') throw new Error('Search Console ownership verification lost');
  if(!['siteFullUser','siteOwner','siteRestrictedUser'].includes(permissionLevel))
    throw new Error('Unknown Search Console permission');
  console.log('Search Console property access verified.');
  const current=await request(mapApi,{headers});
  if(!current.ok && current.status!==404) throw new Error('Sitemap read HTTP '+current.status);
  const missing=current.status===404;
  const info=missing?{}:await current.json();
  const last=Date.parse(info.lastSubmitted);
  const changedAt=Number(execFileSync('git',['log','-1','--format=%ct','--','sitemap.xml'],{encoding:'utf8'}))*1000;
  if((missing || (!info.isPending && last<changedAt && Date.now()-last>86400000))
     && permissionLevel!=='siteRestrictedUser') {
    await verify('sitemap.xml');
    const result=await request(mapApi,{method:'PUT',headers});
    if(!result.ok) throw new Error('Sitemap submit HTTP '+result.status);
    console.log('Sitemap submission accepted.',result.status);
    const reread=await request(mapApi,{headers});
    if(!reread.ok || (await reread.json()).path!==sitemap) throw new Error('Sitemap readback failed');
    console.log('Sitemap readback confirmed.');
  } else if(missing) console.log('::warning::Sitemap missing. Read-only account.');
  else console.log('Sitemap already registered. No resubmission needed.');
  for (const inspectionUrl of pages) {
    const response=await request('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',{
      method:'POST',headers,body:JSON.stringify({siteUrl:site,inspectionUrl,languageCode:'ko-KR'})
    });
    if(!response.ok) throw new Error('URL inspection HTTP '+response.status);
    const status=(await response.json()).inspectionResult?.indexStatusResult;
    if(!status) throw new Error('Missing URL inspection data');
    const coverage=(status.coverageState||'').replace(/[^가-힣a-zA-Z0-9 ,()._-]/gu,'').slice(0,90);
    console.log('Inspection complete',inspectionUrl,'indexed:',status.verdict==='PASS',
      'official canonical:',status.googleCanonical===inspectionUrl);
    console.log('Index details',status.verdict,coverage,'canonical available:',!!status.googleCanonical,
      'fetch:',status.pageFetchState,'indexing:',status.indexingState);
  }
}
const mode=process.argv[2];
if(mode==='naver') await naver();
else if(mode==='google') await google();
else throw new Error('Choose naver or google');
