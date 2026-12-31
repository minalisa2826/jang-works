// Public repository: report operational checks only. Do not log API bodies or tokens.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
const site = 'https://jang-works.vercel.app/';
const sitemap = site + 'sitemap.xml';
const paths = ['index.html','ax-training/index.html'];
const pages = paths.map(path => site + path.replace('index.html',''));
const key = '24961b29af060e5746f2692eaa01aad3';
const { GITHUB_EVENT_NAME:event, BEFORE:before, GITHUB_RUN_ATTEMPT:attempt } = process.env;
const pushed = event === 'push' && /^[0-9a-f]{40}$/.test(before) && !/^0+$/.test(before);
const changes = new Set(pushed ? execFileSync('git',['diff','--name-only',before,'HEAD'],{encoding:'utf8'}).split('\n') : []);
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
        if(path.endsWith('.html') && (/noindex/i.test(r.headers.get('x-robots-tag')||'') ||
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
  await Promise.all([...paths,'robots.txt','sitemap.xml',key+'.txt'].map(verify));
  if(readFileSync(key+'.txt','utf8').trim()!==key) throw new Error('IndexNow verification mismatch');
  console.log('Public site and IndexNow verification passed.');
  const urlList = pages.filter((_,i)=>changes.has(paths[i]));
  if(!urlList.length || attempt!=='1') return console.log('No new page notification needed.');
  const r = await request('https://searchadvisor.naver.com/indexnow',{
    method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},
    body:JSON.stringify({host:new URL(site).host,key,urlList})
  });
  console.log('Naver IndexNow HTTP',r.status,'page count',urlList.length);
  if(![200,202].includes(r.status)) throw new Error('Naver update not accepted');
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
