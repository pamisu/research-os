// Integration check with a real Codex app-server, no model or user profile.
// This test client answers only forms in its own disposable fixture.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, cpSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { once } from 'node:events'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createInterface } from 'node:readline'
import { load } from 'js-yaml'
import { writeRegistry } from '../lib/types/registry.js'

async function check(policy, extension, sandbox, expected) {
  const dir = mkdtempSync(join(tmpdir(), 'ros-host-'))
  const root = join(dir, 'frame-ready')
  const read = path => readFileSync(join(root, path), 'utf8')
  cpSync('evals/fixtures/frame-ready', root, {recursive:true})
  const original = read('rulings/rulings.yaml')
  const project = read('project.yaml')
  await writeRegistry(dir, [{id:'frame-ready', root:'frame-ready', lifecycle:'active'}])
  const plugin = resolve(process.env.ROS_TEST_PLUGIN_DIR || 'codex')
  writeFileSync(join(dir, 'config.toml'), `[mcp_servers.research_os]
command = ${JSON.stringify(process.execPath)}
args = [${JSON.stringify(join(plugin, 'runtime/ros.mjs'))},"--mcp"]
[projects.${JSON.stringify(dir)}]
trust_level = "trusted"
`)
  const app = spawn(process.env.ROS_CODEX || 'codex', ['app-server'], {
    cwd:dir, env:{...process.env, CODEX_HOME:dir}, windowsHide:true,
  })
  const closed = once(app, 'close')
  const timer = setTimeout(() => app.kill(), 30000)
  const send = x => app.stdin.write(JSON.stringify(x)+'\n')
  const request = (id,method,params) => send({id,method,params})
  let forms = 0
  let threadId
  const call = id => request(id,'mcpServer/tool/call',{
    threadId,server:'research_os',tool:'research_decide',arguments:{directory:root,confirmation:'form'},
  })
  try {
    app.stderr.resume()
    request(1,'initialize',{clientInfo:{name:'ros_test',version:'1'},capabilities:{
      experimentalApi:true,extensions:extension ? {'openai/standard-form-input':{}} : {},
    }})
    for await (const line of createInterface({input:app.stdout})) {
      const m = JSON.parse(line)
      if (m.error) throw Error(JSON.stringify(m.error))
      if (m.method && m.id != null) {
        assert.equal(m.method,'mcpServer/elicitation/request')
        if (!forms) assert.ok(m.params.message.includes(root))
        forms++
        const result = expected==='probe' ? {action:'accept',content:{choice:'仅检查会话表单'}}
          : expected==='submit' ? {action:'accept',content:[
            {choice:'新增要求',note:'临时项目表单测试'},
            {choice:'撤回要求'}, {choice:'【全项目】临时项目表单测试'},
            {choice:'临时项目测试结束'}, {choice:'确认撤回'},
          ][forms-1]} : {action:'cancel'}
        send({id:m.id,result})
        continue
      }
      if (m.id===1) {
        send({method:'initialized'})
        request(2,'thread/start',{cwd:dir,threadSource:'user',approvalPolicy:policy,sandbox,ephemeral:true})
      }
      if (m.id===2) {
        threadId=m.result.thread.id
        call(3)
      }
      if (m.id===3 || m.id===4) {
        const text=m.result.content[0].text
        assert.equal(read('project.yaml'),project)
        if (expected==='submit') {
          assert.ok(!m.result.isError,text)
          const row=load(read('rulings/rulings.yaml')).rulings.at(-1)
          assert.equal(row.quote,'临时项目表单测试')
          if (m.id===3) {
            assert.equal(row.dropped,undefined)
            call(4)
            continue
          }
          assert.equal(forms,5)
          assert.equal(row.dropped.reason,'临时项目测试结束')
          const events=read('ledger/events.jsonl').trim().split('\n').map(JSON.parse)
          assert.deepEqual(events.slice(-2).map(e=>[e.type,e.actor]),[['ruling.add','human'],['ruling.drop','human']])
        } else {
          assert.equal(forms,expected==='decline'?0:1)
          if (expected==='probe') {
            assert.ok(!m.result.isError && text.includes('未提交决定'),text)
          } else {
            assert.ok(m.result.isError && text.includes(expected),text)
          }
          assert.equal(read('rulings/rulings.yaml'),original)
        }
        console.log({policy,extension,sandbox,forms,expected})
        return
      }
    }
    throw Error('Codex app-server exited before a receipt')
  } finally {
    clearTimeout(timer)
    app.kill()
    await closed
    rmSync(dir,{recursive:true,force:true,maxRetries:5})
  }
}

await check('never',false,'danger-full-access','decline')
await check('never',true,'danger-full-access','cancel')
await check('on-request',false,'danger-full-access','cancel')
await check('on-request',false,'workspace-write','probe')
await check('on-request',false,'workspace-write','submit')
