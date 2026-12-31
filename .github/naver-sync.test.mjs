import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncNaver } from './naver-sync.mjs';

const paths=['index.html','ax-training/index.html','education-cases/index.html'];
const pages=['https://jang-works.vercel.app/','https://jang-works.vercel.app/ax-training/','https://jang-works.vercel.app/education-cases/'];
function fixture(diff='',status=200) {
  const posts=[];
  const env={GITHUB_SHA:'a'.repeat(40),GITHUB_RUN_ID:'3',ACTIONS_READ_TOKEN:'mock'};
  const runs=[3,2,1].map(id=>({id,head_sha:String(id).repeat(40),head_branch:'main',event:'push',
    head_repository:{full_name:'minalisa2826/jang-works'}}));
  const request=async(url,options)=>{
    if(url==='https://searchadvisor.naver.com/indexnow'){
      assert.equal(options.headers.Authorization,undefined);
      posts.push(JSON.parse(options.body));
      return {status};
    }
    assert.ok(url.startsWith('https://api.github.com/repos/minalisa2826/jang-works/actions/'));
    assert.equal(options.headers.Authorization,'Bearer mock');
    assert.ok(!url.endsWith('/3/jobs'));
    if(url.includes('workflows/'))return Response.json({workflow_runs:runs});
    const failed=url.endsWith('/2/jobs');
    return Response.json({jobs:[{name:'google',conclusion:failed?'success':'failure'},
      {name:'naver',conclusion:failed?'failure':'success'}]});
  };
  const git=(cmd,...args)=>{
    if(cmd==='rev-parse') return env.GITHUB_SHA;
    assert.equal(args[1],'1'.repeat(40));
    return cmd==='diff'?diff:'';
  };
  return {posts,runs,go:()=>syncNaver({request,paths,pages,key:'mock',git,env,log:()=>{}})};
}
test('replay a missed change from the last successful Naver job, ignoring Google status',async()=>{
  const t=fixture(paths[1]); await t.go();
  assert.deepEqual(t.posts,[{host:'jang-works.vercel.app',key:'mock',urlList:[pages[1]]}]);
});
test('notify the new education page once with a clean public URL',async()=>{
  const t=fixture(paths[2]); await t.go();
  assert.deepEqual(t.posts,[{host:'jang-works.vercel.app',key:'mock',urlList:[pages[2]]}]);
});
test('skip unchanged pages',async()=>{
  const t=fixture(); await t.go(); assert.equal(t.posts.length,0);
});
test('503 fails the job so the next scheduled run can recover',async()=>{
  const t=fixture(paths[0],503); await assert.rejects(t.go,/not accepted/); assert.equal(t.posts.length,1);
});
test('unknown baseline fails closed',async()=>{
  const t=fixture(paths[0]); t.runs.length=0; await assert.rejects(t.go,/baseline/); assert.equal(t.posts.length,0);
});
