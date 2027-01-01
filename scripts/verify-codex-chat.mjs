import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,cpSync,writeFileSync,appendFileSync,readFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {writeRegistry} from '../lib/types/registry.js'
import assert from 'node:assert/strict'
// Isolated app-server only. Supply the Stop event as a fixture (no model).
// The confirmation itself enters the real UserPromptSubmit hook via turn/start.
const exe=process.env.ROS_CODEX||'codex'
const dir=mkdtempSync(join(tmpdir(),'ros-hook-'))
const env={...process.env,CODEX_HOME:dir}
const root=join(dir,'frame-ready')
cpSync('evals/fixtures/frame-ready',root,{recursive:true})
await writeRegistry(dir,[{id:'frame-ready',root:'frame-ready',lifecycle:'active'}])
writeFileSync(join(dir,'config.toml'),`model_provider="offline"
[model_providers.offline]
name="offline"
base_url="http://127.0.0.1:1"
wire_api="responses"
request_max_retries=0
stream_max_retries=0
[projects.${JSON.stringify(dir)}]
trust_level="trusted"
`)
for(const args of [['marketplace','add',resolve('.')],['add','research-os@research-os-local']]){
 execFileSync(exe,['plugin',...args],{env,cwd:dir,windowsHide:true,stdio:'pipe'})
}
async function run(trusted) {
 const app=spawn(exe,['app-server'],{cwd:dir,env,windowsHide:true})
 const closed=once(app,'close')
 const timer=setTimeout(()=>app.kill(),15000)
 const req=(id,method,params)=>app.stdin.write(JSON.stringify({id,method,params})+'\n')
 let threadId,display,routed=false,skillDelivered=false,restored=false
 const call=(id,args)=>req(id,'mcpServer/tool/call',{threadId,server:'research_os',tool:'research_decide',arguments:args})
 try {
 app.stderr.resume()
 req(1,'initialize',{clientInfo:{name:'ros_test',version:'1'},capabilities:{experimentalApi:true}})
 for await(const l of createInterface({input:app.stdout})){
  const m=JSON.parse(l)
  if(m.error) throw Error(JSON.stringify(m.error))
  if(m.id===1){req(undefined,'initialized');req(2,'hooks/list',{cwds:[dir]})}
  if(m.id===2){
    const d=m.result.data[0]
    const hooks=d.hooks.filter(h=>h.server==='research_os' && h.tool==='research_decide' && h.pluginId?.startsWith('research-os@'))
    assert.deepEqual(hooks.map(h=>h.eventName).sort(),['stop','userPromptSubmit'])
    if(!trusted) return hooks
    assert.ok(hooks.every(h=>h.trustStatus==='trusted'))
    req(3,'thread/start',{cwd:root,threadSource:'user',approvalPolicy:'never',sandbox:'danger-full-access',ephemeral:true})
  }
  if(m.id===3){
    threadId=m.result.thread.id
    req(7,'turn/start',{threadId,input:[{type:'text',text:'/ros'}]})
  }
  if(m.method==='mcpServer/elicitation/request')throw Error('unexpected form')
  if(m.id===4){display=m.result.content[0].text; console.log(display);call(5,{event:'Stop',session:threadId,turn:'fixture',message:display,cwd:root})}
  if(m.id===5)req(6,'turn/start',{threadId,input:[{type:'text',text:'确认'}]})
  if(m.method==='hook/completed'){
    const details=JSON.stringify(m)
    if(details.includes('静默接手') && details.includes('立题段完成'))restored=true
    if(details.includes('Research OS 会话入口 ros') && details.includes('SKILL.md'))skillDelivered=true
    console.log(details.slice(-220))
  }
  if(m.method==='turn/completed'){
    if(routed)return
    assert.ok(restored,'missing progress from project root')
    assert.ok(skillDelivered,'/ros did not reach the plugin hook')
    routed=true
    call(4,{directory:root,proposal:{action:'新增要求',items:['保留原始数据','明确数据来源'],scope:'数据集设计'}})
  }
 }
 throw Error('timeout')
 }finally{clearTimeout(timer);app.kill();await closed}
}
try{
const hs=await run(false)
for(const h of hs){
 const [a,b]=h.currentHash.split('/')
 appendFileSync(dir+'/config.toml','\n[hooks.state.'+JSON.stringify(h.key)+']\ntrusted_hash="'+a+'"\ntrusted_content_hash="'+b+'"\n')
}
await run(true)
const recorded=readFileSync(join(root,'rulings/rulings.yaml'),'utf8')
assert.ok(recorded.includes('保留原始数据') && recorded.includes('明确数据来源'))
assert.equal(recorded.match(/source: confirmed_proposal/g)?.length,2)
} finally {rmSync(dir,{recursive:true,force:true,maxRetries:5})}
