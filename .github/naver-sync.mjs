import { execFileSync } from 'node:child_process';

const repo='minalisa2826/jang-works';
const api='https://api.github.com/repos/'+repo+'/actions/';
const endpoint='https://searchadvisor.naver.com/indexnow';

// A Google failure must not replay an already accepted Naver submission.
// Use only jobs on main for this repository, never logs or data from PRs.
export async function lastSuccess(read, current) {
  const {workflow_runs:runs}=await read('workflows/search-sync.yml/runs?branch=main&per_page=50');
  for(const run of runs) {
    if(String(run.id)===String(current) || run.head_branch!=='main' ||
       run.head_repository?.full_name!==repo ||
       !['schedule','push','workflow_dispatch'].includes(run.event) ||
       !/^[a-f0-9]{40}$/.test(run.head_sha)) continue;
    const {jobs}=await read('runs/'+run.id+'/jobs');
    if(jobs.some(j=>j.name==='naver' && j.conclusion==='success')) return run;
  }
  throw new Error('Naver monitoring needs a verified baseline. No URLs sent.');
}

export async function syncNaver({request,paths,pages,key,env=process.env,log=console.log,
  git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()}) {
  const {ACTIONS_READ_TOKEN:token,GITHUB_RUN_ID:id,GITHUB_SHA:sha}=env;
  if(!token || !id || sha!==git('rev-parse','HEAD')) throw new Error('Unexpected runner context');
  const read=async path=>{
    const r=await request(api+path,{headers:{Authorization:'Bearer '+token}});
    if(!r.ok) throw new Error('Naver job history unavailable: HTTP '+r.status);
    return r.json();
  };
  const base=await lastSuccess(read,id);
  log('Naver previous success',base.id,base.head_sha.slice(0,8));
  git('merge-base','--is-ancestor',base.head_sha,sha);
  const changed=new Set(git('diff','--name-only',base.head_sha,sha,'--',...paths).split('\n'));
  const urlList=pages.filter((_,i)=>changed.has(paths[i]));
  if(!urlList.length) return log('No new page notification needed.');
  if(urlList.some(url=>!['https://jang-works.vercel.app/','https://jang-works.vercel.app/ax-training/','https://jang-works.vercel.app/education-cases/'].includes(url)))
    throw new Error('Unexpected notification target');
  log('Naver changed URLs',urlList.join(' '));
  const r=await request(endpoint,{
    method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},
    body:JSON.stringify({host:'jang-works.vercel.app',key,urlList})
  });
  log('Naver IndexNow HTTP',r.status,'page count',urlList.length);
  if(![200,202].includes(r.status)) throw new Error('Naver update not accepted. Keep previous successful baseline.');
  if(r.status===202) log('Naver key validation pending.');
}
