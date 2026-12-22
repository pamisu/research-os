import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { load } from 'js-yaml'
import { runHost } from '../lib/types/codex/host.js'
import { writeRegistry } from '../lib/types/registry.js'
import { stageRewrite } from '../lib/types/kernel/rebuild.js'

const approve = async (_,manual)=>{assert.equal(manual,false);return 'OK'}
const noPrompt = async ()=>assert.fail('unexpected prompt')
const call = (root,action,input='',ask=noPrompt) => {
  const out = []
  return runHost(root,action,input,ask,x=>out.push(x)).then(()=>out.join('\n'))
}
const human = (root,line)=>call(root,'human','',async (_,manual)=>{assert.ok(manual);return line})
const submit = (root,command,calls=[],ask=approve)=>call(root,'submit',JSON.stringify({command,calls}),ask)
const write = (path,content)=>({tool:'research_write_artifact',args:{path,content}})
const read = (root,path)=>readFileSync(join(root,path),'utf8')
async function fixture(t,name='prove-ready') {
  const ws = mkdtempSync(join(tmpdir(),'ros-codex-'))
  t.after(()=>rmSync(ws,{recursive:true,force:true}))
  const root = join(ws,'中文 project',name)
  cpSync('evals/fixtures/'+name,root,{recursive:true})
  await writeRegistry(ws,[{id:name,root:'中文 project/'+name,lifecycle:'active'}])
  return {root,ws}
}

test('portable Codex CLI routes previews by exact directory and never accepts authority from JSON',async t=>{
  const {root,ws} = await fixture(t)
  const cli = (action,input)=>spawnSync(process.execPath,[resolve('codex/runtime/ros.mjs'),root,action],{input,encoding:'utf8',cwd:ws})
  const before = existsSync(join(root,'ledger/events.jsonl'))
  const preview = cli('preview')
  assert.equal(preview.status,0,preview.stderr)
  assert.match(preview.stdout,/只读预览/)
  const doctor = cli('doctor')
  assert.equal(doctor.status,0,doctor.stderr)
  assert.match(doctor.stdout,/prove-ready/)
  assert.equal(cli('submit','{"command":"/ros-pass","calls":[]}').status,1)
  assert.equal(cli('human').status,1)
  await assert.rejects(call(root,'human','/ros-pass'),/本人/)
  await assert.rejects(submit(root,'/ros-project rebuild other --rewrite',[],noPrompt))
  await assert.rejects(submit(root,'/ros-prove',[{...write('plan.md','x'),args:{project:'other'}}],noPrompt))
  await assert.rejects(submit(root,'/ros-session',[write('handoff.md','x')],async()=>''),/取消/)
  await assert.rejects(call(ws,'doctor'),/确切根目录/)
  assert.equal(existsSync(join(root,'ledger/events.jsonl')),before)
})

test('Codex handles new, adopt and repair through the workspace registry',async t=>{
  const {ws,root}=await fixture(t)
  await submit(ws,'/ros-project new fresh fresh 新项目')
  assert.equal(load(read(ws,'fresh/project.yaml')).stage,'frame')
  mkdirSync(join(ws,'legacy'))
  writeFileSync(join(ws,'legacy','old.md'),'手稿')
  await submit(ws,'/ros-project adopt prior legacy')
  assert.equal(read(ws,'legacy/old.md'),'手稿')
  assert.equal(load(read(ws,'legacy/project.yaml')).id,'prior')
  assert.match(await call(root,'doctor'),/prove-ready/)
  await submit(root,'/ros-project rebuild prove-ready')
  assert.equal(load(read(root,'project.yaml')).id,'prove-ready')
})

test('human gate, pass, back, verbatim ruling and normal writing share DSH records',async t=>{
  const {root}=await fixture(t,'frame-ready')
  await human(root,'/ros-pass')
  assert.equal(load(read(root,'project.yaml')).stage,'prove')
  await human(root,'/ros-back 进一步核对对照条件')
  await human(root,'/ros-rule 希望先验证另一种训练方法。')
  assert.match(read(root,'rulings/rulings.yaml'),/希望先验证另一种训练方法。/)
  const plan = read(root,'plan.md')
  await submit(root,'/ros-frame',[write('plan.md',plan+'\n补充说明。')])
  assert.match(read(root,'plan.md'),/version: 2/)
  assert.match(read(root,'ledger/events.jsonl'),/artifact.write/)
  const empty = await fixture(t,'frame-empty')
  await assert.rejects(human(empty.root,'/ros-pass'))
  assert.equal(load(read(empty.root,'project.yaml')).stage,'frame')
})

test('Codex executes an actual local command and stops a batch on failure',async t=>{
  const {root}=await fixture(t)
  const run = command=>({tool:'research_run',args:{experiment:'e1',command}})
  const receipt = await submit(root,'/ros-prove',[run('node -e "console.log(6*7)"')])
  assert.match(receipt,/42/)
  const record=()=>load(read(root,'experiments/e1/run.yaml'))
  assert.equal(record().machine.written_by,'research_run')
  assert.equal(record().exit_code,0)
  assert.deepEqual(record().outputs,[])
  assert.match(receipt,/暂不判定/)
  const before = read(root,'plan.md')
  await assert.rejects(submit(root,'/ros-prove',[run('node -e "process.exit(3)"'),write('plan.md',before+'\n改动')]),/exit=3/)
  assert.equal(record().exit_code,3)
  assert.equal(read(root,'plan.md'),before)
  await assert.rejects(submit(root,'/ros-prove',[run('rm claims/claims.yaml')]))
  assert.ok(existsSync(join(root,'claims/claims.yaml')))
})

test('Codex writes a figure and rejects late edits to reviewed drafts',async t=>{
  const {root}=await fixture(t,'present-ready')
  await submit(root,'/ros-present',[{tool:'research_write_figure',args:{path:'paper/figures/demo.csv',content:'x,y\n1,2\n'}}])
  assert.equal(read(root,'paper/figures/demo.csv'),'x,y\n1,2\n')
  await stageRewrite(root,'plan.md',read(root,'plan.md')+'\n草稿')
  await assert.rejects(submit(root,'/ros-project rebuild present-ready --rewrite',[
    {tool:'research_write_artifact',args:{path:'plan.md',use_draft:true}},
  ],async()=>{
    const path=join(root,'other/rebuild-drafts/plan.md.json')
    writeFileSync(path,readFileSync(path,'utf8').replace('草稿','另一份草稿'))
    return 'OK'
  }),/草稿发生变化/)
  assert.doesNotMatch(read(root,'plan.md'),/另一份草稿/)
})

test('Codex conversation confirms one batch, keeps rulings verbatim and rejects stale replies', {timeout:30000}, async t=>{
  const {root}=await fixture(t,'frame-ready')
  const config=JSON.parse(read('codex','.mcp.json')).mcpServers.research_os
  const server=spawn(process.execPath,config.args,{cwd:resolve('codex',config.cwd),stdio:['pipe','pipe','inherit']})
  t.after(()=>server.kill())
  const lines=createInterface({input:server.stdout})[Symbol.asyncIterator]()
  const send = msg=>server.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n')
  const receive = async()=>JSON.parse((await lines.next()).value)
  const request = (id,method,params)=>send({id,method,params})
  const decide = (id,args={})=>request(id,'tools/call',{name:'research_decide',arguments:{directory:root,...args}})
  const submit = id=>request(id,'tools/call',{name:'research_submit',arguments:{
    directory:root,command:'/ros-frame',calls:[write('plan.md',read(root,'plan.md')+'\n会话确认后写入。')],
  }})
  const accept = (id,content)=>send({id,result:{action:'accept',content}})
  const initial = read(root,'plan.md')
  request(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{elicitation:{form:{}}}})
  assert.ok((await receive()).result.capabilities.tools)
  decide(2,{choice:'推进阶段'})
  assert.equal((await receive()).result.isError,true)
  decide(3)
  const prompt=await receive()
  assert.equal(prompt.method,'elicitation/create')
  assert.ok(prompt.params.requestedSchema.properties.choice.enum.includes('推进阶段'))
  send({id:prompt.id,result:{action:'cancel'}})
  assert.equal((await receive()).result.isError,true)
  assert.equal(load(read(root,'project.yaml')).stage,'frame')
  decide(4)
  const next=await receive()
  accept(prompt.id,{choice:'推进阶段'})
  accept(next.id,{choice:'记录裁决',note:'请先保留旧实验。'})
  assert.match((await receive()).result.content[0].text,/裁决/)
  assert.match(read(root,'rulings/rulings.yaml'),/请先保留旧实验。/)
  assert.equal(load(read(root,'project.yaml')).stage,'frame')
  submit(5)
  const first=await receive()
  assert.match(first.params.message,/写入 plan.md/)
  assert.doesNotMatch(first.params.message,/会话确认后写入/)
  send({method:'notifications/cancelled',params:{requestId:5}})
  assert.equal((await receive()).result.isError,true)
  assert.equal(read(root,'plan.md'),initial)
  submit(6)
  const second=await receive()
  accept(first.id,{confirm:true})
  accept(second.id,{confirm:false})
  assert.equal((await receive()).result.isError,true)
  assert.equal(read(root,'plan.md'),initial)
  submit(7)
  accept((await receive()).id,{confirm:true})
  assert.match((await receive()).result.content[0].text,/wrote plan.md/)
  assert.match(read(root,'plan.md'),/会话确认后写入/)
})
