import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { load } from 'js-yaml'
import { runHost } from '../lib/types/codex/host.js'
import { writeRegistry } from '../lib/types/registry.js'
import { stageRewrite } from '../lib/types/kernel/rebuild.js'

const noPrompt = async ()=>assert.fail('unexpected prompt')
const call = (root,action,input='',ask=noPrompt) => {
  const out = []
  return runHost(root,action,input,ask,x=>out.push(x)).then(()=>out.join('\n'))
}
const human = (root,line)=>call(root,'human','',async ()=>line)
const submit = (root,command,calls=[])=>call(root,'submit',JSON.stringify({command,calls}))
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
  await assert.rejects(submit(root,'/ros-project rebuild other --rewrite'))
  await assert.rejects(submit(root,'/ros-prove',[{...write('plan.md','x'),args:{project:'other'}}]))
  await assert.rejects(submit(root,'/ros-pass',[write('plan.md','x')]))
  await assert.rejects(submit(root,'/ros-rule 代填',[write('plan.md','x')]))
  await assert.rejects(submit(root,'/ros-prove',[write('rulings/rulings.yaml','rulings: []')]),/research_decide/)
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
  await human(root,'/ros-add-rule 希望先验证另一种训练方法。')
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
  await assert.rejects(submit(root,'/ros-prove',[run('echo no > ../outside.txt')]),/当前项目内/)
  assert.ok(!existsSync(join(root,'../outside.txt')))
  assert.ok(existsSync(join(root,'claims/claims.yaml')))
})

test('Codex writes a figure and refuses drafts when the original changed',async t=>{
  const {root}=await fixture(t,'present-ready')
  await submit(root,'/ros-present',[{tool:'research_write_figure',args:{path:'paper/figures/demo.csv',content:'x,y\n1,2\n'}}])
  assert.equal(read(root,'paper/figures/demo.csv'),'x,y\n1,2\n')
  await stageRewrite(root,'plan.md',read(root,'plan.md')+'\n草稿')
  writeFileSync(join(root,'plan.md'),read(root,'plan.md')+'\n并行修改')
  await assert.rejects(submit(root,'/ros-project rebuild present-ready --rewrite',[
    {tool:'research_write_artifact',args:{path:'plan.md',use_draft:true}},
  ]),/原文已经变化/)
  assert.match(read(root,'plan.md'),/并行修改/)
  assert.ok(existsSync(join(root,'other/rebuild-drafts/plan.md.json')))
})

test('Codex checks each reviewed draft again after backup and stops before a changed draft',async t=>{
  const {root,ws}=await fixture(t)
  const key=process.platform==='win32'?'USERPROFILE':'HOME'
  const old=process.env[key]
  process.env[key]=ws
  t.after(()=>{if (old===undefined) delete process.env[key]; else process.env[key]=old})
  const before=read(root,'plan.md')
  const {draft}=await stageRewrite(root,'plan.md',before+'\n原草稿')
  const input=JSON.stringify({command:'/ros-project rebuild prove-ready --rewrite',
    calls:[{tool:'research_write_artifact',args:{path:'plan.md',use_draft:true}}]})
  await assert.rejects(runHost(root,'submit',input,noPrompt,receipt=>{
    if (receipt.includes('备份和排除清单')) writeFileSync(join(root,draft),read(root,draft).replace('原草稿','新的草稿'))
  }),/草稿发生变化/)
  assert.equal(read(root,'plan.md'),before)
  assert.match(read(root,draft),/新的草稿/)
})

async function connect(t,home,capabilities) {
  const plugin=process.env.ROS_TEST_PLUGIN_DIR || resolve('codex')
  const config=JSON.parse(read(plugin,'.mcp.json')).mcpServers.research_os
  const server=spawn(process.execPath,config.args,{cwd:resolve(plugin,config.cwd),stdio:['pipe','pipe','inherit'],
    env:{...process.env,HOME:home,USERPROFILE:home}})
  t.after(()=>server.kill())
  const lines=createInterface({input:server.stdout})[Symbol.asyncIterator]()
  const send = msg=>server.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n')
  const receive = async()=>JSON.parse((await lines.next()).value)
  const request = (id,method,params)=>send({id,method,params})
  request(1,'initialize',{protocolVersion:'2025-11-25',capabilities})
  assert.ok((await receive()).result.capabilities.tools)
  send({method:'notifications/initialized'})
  return {request,receive,send,plugin}
}

test('legacy form capability omits mode and reports decline without assuming user intent',async t=>{
  const {root,ws}=await fixture(t,'frame-ready')
  const {request,send,receive}=await connect(t,ws,{elicitation:{}})
  request(2,'tools/call',{name:'research_decide',arguments:{directory:root,confirmation:'form'}})
  const prompt=await receive()
  assert.equal(prompt.params.mode,undefined)
  send({id:prompt.id,result:{action:'decline'}})
  assert.match((await receive()).result.content[0].text,/decline.*legacy.*耗时.*未修改项目/)
  assert.equal(load(read(root,'project.yaml')).stage,'frame')
})

test('Codex Goal and implemented plans restrict each submission independently', {timeout:30000}, async t=>{
  const {root,ws}=await fixture(t)
  const {request,receive}=await connect(t,ws,{})
  let id=10
  const run=async (execution,command,calls)=>{
    request(++id,'tools/call',{name:'research_submit',arguments:{directory:root,command,calls,execution}})
    const reply=await receive()
    assert.equal(reply.id,id)
    return reply.result
  }
  const goal={source:'goal'}, plan={source:'plan'}
  const experiment={tool:'research_run',args:{experiment:'e1',command:'node -e "console.log(42)"'}}
  const before=read(root,'project.yaml')
  const ledger=()=>existsSync(join(root,'ledger/events.jsonl'))?read(root,'ledger/events.jsonl'):''
  const initial=ledger()
  for (const source of [null,{}, {source:'persistent'}, {...plan,allow_run:'true'}, {...goal,extra:true}])
    assert.match((await run(source,'/ros-prove',[experiment])).content[0].text,/自主提交须/)
  for (const command of ['/ros-pass','/ros-new id id','/ros-adopt id id','/ros-rebuild 适配','/ros-add-rule'])
    assert.match((await run(goal,command,[])).content[0].text,/自主任务只允许/)
  assert.match((await run(plan,'/ros-prove',[{tool:'research_retire',args:{}}])).content[0].text,/清退/)
  assert.ok((await run(goal,'/ros-prove',[write('rulings/rulings.yaml','x')])).isError)
  assert.match((await run(plan,'/ros-prove',[experiment])).content[0].text,/预算/)
  assert.equal(ledger(),initial)
  assert.equal(read(root,'project.yaml'),before)
  const result=await run({...goal,allow_run:true},'/ros-prove',[experiment])
  assert.match(result.content[0].text,/42/)
  assert.ok(!result.isError)
  const after=ledger()
  assert.match((await run(goal,'/ros-prove',[experiment])).content[0].text,/预算/)
  assert.equal(ledger(),after)
  const saved=await run(plan,'/ros-save',[write('handoff.md',read(root,'handoff.md')+'\n计划已执行。')])
  assert.ok(!saved.isError,saved.content[0].text)
  assert.match(read(root,'handoff.md'),/计划已执行/)
  assert.match(ledger().slice(after.length),/artifact.write/)
})

test('Codex asks only for human decisions and ignores stale or invalid replies', {timeout:30000}, async t=>{
  const {root,ws}=await fixture(t,'frame-ready')
  const {request,send,receive}=await connect(t,ws,{elicitation:{form:{}}})
  const decide = (id,args={confirmation:'form'})=>request(id,'tools/call',{name:'research_decide',arguments:{directory:root,...args}})
  const submit = id=>request(id,'tools/call',{name:'research_submit',arguments:{
    directory:root,command:'/ros-frame',calls:[write('plan.md',read(root,'plan.md')+'\n按会话授权写入。')],
  }})
  const accept = (id,content)=>send({id,result:{action:'accept',content}})
  const initial = read(root,'plan.md')
  request(11,'tools/list',{})
  const tools=(await receive()).result.tools
  assert.deepEqual(tools.map(t=>t.name).sort(),['research_decide','research_submit'])
  const decision=tools.find(t=>t.name==='research_decide')
  assert.deepEqual(Object.keys(decision.inputSchema.properties),['directory','proposal','confirmation'])
  assert.equal(decision.inputSchema.additionalProperties,false)
  decide(12,{interface:'windows'})
  assert.equal((await receive()).result.isError,true)
  decide(2,{choice:'推进阶段'})
  assert.equal((await receive()).result.isError,true)
  const beforeLedger=existsSync(join(root,'ledger/events.jsonl'))?read(root,'ledger/events.jsonl'):null
  decide(14,{})
  assert.match((await receive()).result.content[0].text,/未打开表单/)
  decide(13)
  const probe=await receive()
  assert.equal(probe.params.requestedSchema.properties.choice.enum[0],'仅检查会话表单')
  accept(probe.id,{choice:'仅检查会话表单'})
  assert.match((await receive()).result.content[0].text,/未提交决定/)
  assert.equal(existsSync(join(root,'ledger/events.jsonl'))?read(root,'ledger/events.jsonl'):null,beforeLedger)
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
  accept(next.id,{choice:'新增要求',note:'请先保留旧实验。'})
  assert.match((await receive()).result.content[0].text,/已新增要求/)
  assert.match(read(root,'rulings/rulings.yaml'),/请先保留旧实验。/)
  assert.equal(load(read(root,'project.yaml')).stage,'frame')
  for (const [id,packet,why] of [
    [5,{error:{code:-32603,message:'private details'}},/MCP -32603/],
    [6,{result:{action:'decline'}},/decline.*不重试/],
    [7,{result:{action:'accept',content:{confirm:true}}},/有效答复/],
  ]) {
    decide(id)
    send({id:(await receive()).id,...packet})
    const result=(await receive()).result
    assert.ok(result.isError)
    assert.match(result.content[0].text,why)
    assert.doesNotMatch(result.content[0].text,/private details|已取消/)
  }
  const first = load(read(root,'rulings/rulings.yaml')).rulings.at(-1)
  assert.equal(first.dropped,undefined)
  decide(10)
  accept((await receive()).id,{choice:'撤回要求'})
  const selection = await receive()
  const options = selection.params.requestedSchema.properties.choice.enum
  assert.ok(options.includes('【全项目】'+first.quote))
  assert.ok(!options.some(label=>label.includes(first.id)))
  accept(selection.id,{choice:'【全项目】'+first.quote})
  accept((await receive()).id,{choice:'本次限制已经结束'})
  accept((await receive()).id,{choice:'确认撤回'})
  assert.match((await receive()).result.content[0].text,/撤回/)
  assert.equal(load(read(root,'rulings/rulings.yaml')).rulings.at(-1).dropped.reason,'本次限制已经结束')
  submit(8)
  send({method:'notifications/cancelled',params:{requestId:8}})
  assert.match((await receive()).result.content[0].text,/中止请求/)
  assert.equal(read(root,'plan.md'),initial)
  submit(9)
  assert.match((await receive()).result.content[0].text,/wrote plan.md/)
  assert.match(read(root,'plan.md'),/按会话授权写入/)
  assert.equal(load(read(root,'project.yaml')).stage,'frame')
})

test('Codex migrates reviewed drafts through the packaged MCP server without forms', {timeout:60000}, async t=>{
  const {root,ws}=await fixture(t)
  const {request,receive,plugin}=await connect(t,ws,{})
  const docs=['plan.md','claims/claims.yaml','literature/survey.md','literature/novelty.md','handoff.md']
  const saved=Object.fromEntries([...docs,'experiments/e1/verdict.md','evidence/frozen.yaml','project.yaml'].map(p=>[p,read(root,p)]))
  const work=(args,input)=>{
    const result=spawnSync(process.execPath,[join(plugin,'work.mjs'),root,...args],{cwd:ws,input,encoding:'utf8'})
    assert.equal(result.status,0,result.stderr)
    return JSON.parse(result.stdout)
  }
  const version=work([]).保存讨论所需版本
  for (const file of docs) {
    const updated=saved[file].replace(/(based_on_plan|plan_version): 1/, '$1: 2')
    work(['--draft',file,version],updated+'\n'+(file.endsWith('yaml')?'# ':'')+'已核对原始证据。\n')
  }
  request(2,'tools/call',{name:'research_decide',arguments:{directory:root,confirmation:'form'}})
  assert.match((await receive()).result.content[0].text,/不支持研究者决定/)
  const batch={directory:root,command:'/ros-project rebuild prove-ready --rewrite',
    calls:docs.map(path=>({tool:'research_write_artifact',args:{path,use_draft:true}}))}
  const run=async (id,args)=>{
    request(id,'tools/call',{name:'research_submit',arguments:args})
    const reply=await receive()
    assert.equal(reply.id,id,JSON.stringify(reply))
    return reply.result
  }
  const refused=await run(3,{...batch,calls:[...batch.calls,write('evidence/frozen.yaml','x')]})
  assert.ok(refused.isError)
  assert.equal(read(root,'plan.md'),saved['plan.md'])
  assert.ok(!existsSync(join(ws,'.research-os/backups')))
  const result=await run(4,batch)
  const receipt=result.content[0].text
  assert.ok(!result.isError,receipt)
  const backup=receipt.match(/备份和排除清单在 ([^\r\n]+)/)?.[1]
  assert.ok(backup,receipt)
  const ledger=read(root,'ledger/events.jsonl')
  for (const path of docs) {
    assert.equal(read(join(backup,'project'),path),saved[path])
    assert.match(read(root,path),/已核对原始证据/)
    const draft='other/rebuild-drafts/'+path+'.json'
    assert.ok(ledger.includes(draft))
    assert.ok(!existsSync(join(root,draft)))
  }
  assert.match(read(root,'plan.md'),/version: 2/)
  for (const file of ['experiments/e1/verdict.md','evidence/frozen.yaml','project.yaml'])
    assert.equal(read(root,file),saved[file])
  assert.ok((await run(5,batch)).isError)
  assert.equal(read(root,'ledger/events.jsonl'),ledger)
  const support=['comparisons/cmp-0001.yaml','comparisons/cmp-0002.yaml','comparisons/cmp-0003.yaml',
    'comparisons/_targets.yaml','other/index.yaml','other/assets/voice-examples.md','other/assets/coined.md','other/assets/rejected-terms.md']
  const extra=await run(6,{directory:root,command:'/ros-prove',calls:support.map(path=>
    write(path,path.endsWith('.md')?'写作示例。':read(root,path).replace('project: frame-ready','project: prove-ready')
      .replace('based_on_plan: 1','based_on_plan: 2')+'\n# 已核对配套文稿。\n'))})
  assert.ok(!extra.isError,extra.content[0].text)
  for (const file of support) assert.match(read(root,file),/写作示例|已核对配套文稿/)
  for (const file of ['experiments/e1/verdict.md','evidence/frozen.yaml','project.yaml'])
    assert.equal(read(root,file),saved[file])
})

test('Codex refuses plugin checkouts and installed packages as project targets',async t=>{
  const {root,ws}=await fixture(t)
  for (const dir of ['checkout/codex','installed']) {
    mkdirSync(join(ws,dir,'.codex-plugin'),{recursive:true})
    writeFileSync(join(ws,dir,'.codex-plugin/plugin.json'),'{"name":"research-os"}')
    const target=dir.split('/')[0]
    await assert.rejects(submit(ws,'/ros-project adopt other '+target),/插件目录/)
    await assert.rejects(submit(join(ws,target),'/ros-project new other nested'),/插件目录/)
    assert.ok(!existsSync(join(ws,target,'project.yaml')))
    const work=spawnSync(process.execPath,[resolve('codex/work.mjs'),root,'--draft','plan.md','unused'],
      {cwd:join(ws,target),input:'x',encoding:'utf8'})
    assert.match(work.stderr,/插件目录/)
  }
  symlinkSync(join(ws,'installed'),join(root,'reviews','alias'),'junction')
  await assert.rejects(submit(root,'/ros-review',[write('reviews/alias/review.md','x')]),/路径含链接/)
  assert.ok(!existsSync(join(ws,'installed/review.md')))
  mkdirSync(join(ws,'codex/.codex-plugin'),{recursive:true})
  writeFileSync(join(ws,'codex/.codex-plugin/plugin.json'),'{"name":"research-os"}')
  await assert.rejects(submit(root,'/ros-prove',[write('plan.md','x')]),/插件目录/)
  await assert.rejects(human(root,'/ros-pass'),/插件目录/)
})

test('flat Codex commands restrict handoff writes and require a live decision to edit a requirement',async t=>{
  const {ws,root}=await fixture(t,'frame-ready')
  const initial=read(root,'handoff.md')
  await assert.rejects(submit(root,'/ros-session',[write('handoff.md',initial)]))
  await assert.rejects(submit(root,'/ros-save',[write('plan.md','wrong')]),/只能提交/)
  await assert.rejects(submit(root,'/ros-edit-rule',[write('plan.md','wrong')]))
  assert.equal(read(root,'handoff.md'),initial)
  await submit(root,'/ros-save',[write('handoff.md',initial+'\n本轮补充。')])
  assert.match(read(root,'handoff.md'),/本轮补充/)
  await submit(ws,'/ros-new demo "folder with spaces" 名称')
  assert.match(await call(ws,'projects'),/名称/)
  await human(root,'/ros-add-rule 保留样本')
  const steps=['/ros-edit-rule','【全项目】保留样本','保留样本和原始标注','确认修改']
  await runHost(root,'human','',async()=>steps.shift(),()=>{})
  assert.match(await call(root,'rules'),/保留样本和原始标注/)
  assert.match(await call(root,'rule-history'),/保留样本 → 保留样本和原始标注/)
})

test('chat decisions require an unchanged preview and the next human prompt of the same session',async t=>{
  const {root,ws}=await fixture(t,'frame-ready')
  const {request,receive}=await connect(t,ws,{})
  const rules=()=>load(read(root,'rulings/rulings.yaml')).rulings
  const initial=rules().length
  let i=0
  async function send(args,meta={}){
    request(++i+10,'tools/call',{name:'research_decide',arguments:args,_meta:{threadId:'local',...meta}})
    const r=await receive()
    return r.result.content[0].text
  }
  const items=['核对采集依据','保留原始记录']
  const draft=(proposal={action:'新增要求',items,scope:'数据集设计'})=>send({directory:root,proposal},{callId:'model'})
  const hook=(event,message,meta)=>send({event,session:'local',turn:String(i),cwd:ws,message},meta)
  const show=(text)=>hook('Stop',text)
  const reply=(text,meta)=>hook('UserPromptSubmit',text,meta)
  await show((await draft())+'擅自追加')
  await reply('确认')
  assert.equal(rules().length,initial)
  await show(await draft())
  await reply('再修改一下')
  await reply('确认')
  assert.equal(rules().length,initial)
  await show(await draft())
  await reply('确认',{callId:'model'})
  await reply('确认',{threadId:'other'})
  assert.equal(rules().length,initial)
  writeFileSync(join(root,'rulings/rulings.yaml'),read(root,'rulings/rulings.yaml')+'# updated\n')
  assert.match(await reply('确认'),/变化/)
  assert.equal(rules().length,initial)
  const preview=await draft()
  assert.ok(items.every(item=>preview.includes(item)))
  await show(preview)
  assert.match(await reply('确认'),/已新增/)
  await reply('确认')
  assert.equal(rules().length,initial+2)
  assert.deepEqual(rules().slice(-2).map(r=>r.quote),items)
  await show(await draft({action:'修改要求',original:items[0],text:'核对采集授权依据'}))
  await reply('确认')
  assert.equal(rules().at(-1).quote,'核对采集授权依据')
  await show(await draft({action:'撤回要求',original:items[1],text:'复核已完成'}))
  await reply('确认')
  assert.equal(rules().at(-2).dropped.reason,'复核已完成')
  await show(await draft({action:'推进阶段'}))
  await reply('确认')
  assert.equal(load(read(root,'project.yaml')).stage,'prove')
  await show(await draft({action:'回退阶段',text:'需要另行核对'}))
  await reply('确认')
  assert.equal(load(read(root,'project.yaml')).stage,'frame')
  await show(await draft({action:'删除项目'}))
  await reply('确认')
  assert.ok(existsSync(root))
})

test('form decisions confirm an AI batch once, or accept manually entered lines',async t=>{
  const {root,ws}=await fixture(t,'frame-ready')
  const {request,receive,send}=await connect(t,ws,{elicitation:{form:{}}})
  const rules=()=>load(read(root,'rulings/rulings.yaml')).rulings
  const before=rules().length
  const items=['核对采集依据','保留原始记录']
  function submit(id,fields={}){
    request(id,'tools/call',{name:'research_decide',arguments:{directory:root,...fields}})
  }
  function accept(prompt,content){send({id:prompt.id,result:{action:'accept',content}})}
  const fields={confirmation:'form',proposal:{action:'新增要求',items}}
  submit(2,fields)
  const cancelled=await receive()
  assert.ok(items.every(x=>cancelled.params.message.includes(x)))
  send({id:cancelled.id,result:{action:'decline'}})
  assert.ok((await receive()).result.isError)
  assert.equal(rules().length,before)
  submit(3,fields)
  accept(await receive(),{choice:'确认'})
  assert.ok(!(await receive()).result.isError)
  assert.deepEqual(rules().slice(-2).map(r=>r.quote),items)
  submit(4,{...fields,proposal:{action:'新增要求',items:[items[0],'不应写入的要求']}})
  assert.ok((await receive()).result.isError)
  assert.equal(rules().length,before+2)
  submit(5,{confirmation:'form'})
  accept(await receive(),{choice:'新增要求',note:'要求甲完整内容\r\n要求乙完整内容'})
  accept(await receive(),{choice:'确认新增'})
  assert.ok(!(await receive()).result.isError)
  assert.equal(rules().length,before+4)
})

test('Codex treats slash commands as plain text without selecting a skill or a form',async t=>{
  const {root,ws}=await fixture(t)
  const {request,receive}=await connect(t,ws,{elicitation:{form:{}}})
  let id=10
  async function route(message){
    request(++id,'tools/call',{name:'research_decide',_meta:{threadId:'local'},
      arguments:{event:'UserPromptSubmit',session:'local',turn:String(id),cwd:root,message}})
    return JSON.parse((await receive()).result.content[0].text).hookSpecificOutput?.additionalContext
  }
  assert.equal(await route('/ros-prove 分析结果'),undefined)
  for (const text of ['/ros','/ros-save','/ros-pass','/ros-prove 分析结果','ros-prove','／ros-prove 分析','/ros-session','确认'])
    assert.equal(await route(text),undefined)
  assert.equal(load(read(root,'project.yaml')).stage,'prove')
})

test('ordinary messages never inject project data, including new threads and directory changes',async t=>{
  const {root,ws}=await fixture(t,'frame-ready')
  const {request,receive}=await connect(t,ws,{})
  let id=20
  async function prompt(cwd,session='local',message='继续分析'){
    request(++id,'tools/call',{name:'research_decide',_meta:{threadId:session},
      arguments:{event:'UserPromptSubmit',session,turn:String(id),cwd,message}})
    return JSON.parse((await receive()).result.content[0].text).hookSpecificOutput?.additionalContext
  }
  assert.equal(await prompt(ws),undefined)
  assert.equal(await prompt(root),undefined)
  assert.equal(await prompt(root,'other','/ros'),undefined)
  assert.equal(await prompt(ws),undefined)
  assert.equal(await prompt(root),undefined)
  assert.match(await call(root,'research_context'),/立题段完成/)
  assert.equal(await prompt(root,'local','ros-prove'),undefined)
  assert.equal(load(read(root,'project.yaml')).stage,'frame')
})

test('adaptation preserves research, migrates legacy stage and leaves no second event',async t=>{
  const {root}=await fixture(t)
  const paths=['plan.md','handoff.md','claims/claims.yaml','evidence/frozen.yaml','rulings/rulings.yaml']
  const before=paths.map(p=>read(root,p))
  writeFileSync(join(root,'project.yaml'),read(root,'project.yaml').replace('stage: prove','stage: experiment'))
  rmSync(join(root,'lessons/lessons.yaml'),{force:true})
  mkdirSync(join(root,'rejections'),{recursive:true})
  writeFileSync(join(root,'rejections/rejections.yaml'),'rejections: [{id: reject, what: old, why: failed}]')
  writeFileSync(join(root,'rejections/notes.md'),'keep')
  await assert.rejects(submit(root,'/ros-rebuild 适配',[write('plan.md','oops')]))
  assert.match(await submit(root,'/ros-rebuild 适配'),/已适配/)
  assert.equal(load(read(root,'project.yaml')).stage,'prove')
  assert.match(read(root,'lessons/lessons.yaml'),/old/)
  assert.equal(read(root,'rejections/notes.md'),'keep')
  assert.match(read(root,'rejections/rejections.yaml'),/reject/)
  const log=read(root,'ledger/events.jsonl')
  assert.match(await submit(root,'/ros-rebuild 适配'),/无需重建/)
  assert.equal(read(root,'ledger/events.jsonl'),log)
  assert.deepEqual(paths.map(p=>read(root,p)),before)
  await assert.rejects(submit(root,'/ros-review',[write('plan.md',before[0])]),/评审只/)
})

test('unknown stage and unreadable legacy rows cannot become fresh defaults',async t=>{
  const {root}=await fixture(t)
  const project=read(root,'project.yaml')
  writeFileSync(join(root,'project.yaml'),project.replace('stage: prove','stage: unknown'))
  await assert.rejects(submit(root,'/ros-rebuild 适配'),/阶段不明/)
  writeFileSync(join(root,'project.yaml'),project)
  rmSync(join(root,'lessons/lessons.yaml'),{force:true})
  mkdirSync(join(root,'rejections'),{recursive:true})
  writeFileSync(join(root,'rejections/rejections.yaml'),'rejections: [{}]')
  await assert.rejects(submit(root,'/ros-rebuild 适配'),/无法识别/)
  assert.ok(!existsSync(join(root,'lessons/lessons.yaml')))
})
