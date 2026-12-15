// Local source and evidence. Do not copy generated secrets, databases, caches or model weights.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const archive='SmartNest-handover.zip'
const names=['.env.example','.gitattributes','.gitignore','README.md','PLAN.md','CHECKLIST.md','compose.yaml','contracts','backend','frontend','firmware','docs','evaluation','scripts','infra']
const excluded=new Set(['dist','target','.pio','node_modules','config.h','smartnest_config.h','.DS_Store','.idea','.git','.vscode'])
const files=[]
const secrets=fs.readFileSync('.env','utf8').split(/\r?\n/).filter(l=>/^(DB_PASSWORD|API_PASS|SIM_PASS|BOARD_PASS|DEMO_PASSWORD|AI_KEY)=/.test(l)).map(t=>t.substring(t.indexOf('=')+1)).filter(v=>v.length>=8)
function visit(file){
 const name=path.basename(file)
 if(excluded.has(name)||name.startsWith('.env')&&name!=='.env.example')return
 assert(!fs.lstatSync(file).isSymbolicLink(),file)
 if(fs.statSync(file).isDirectory()){
   fs.readdirSync(file).forEach(item=>visit(file+'/'+item));return
 }
 assert(!/\.(?:key|pem|pfx|dump|log|gguf|sqlite|bak|tmp)$/i.test(file),'Unexpected file '+file)
 const bytes=fs.readFileSync(file)
 for(const secret of secrets)assert(!bytes.includes(secret),'Secret detected in '+file)
 files.push([file,createHash('sha256').update(bytes).digest('hex')])
}
names.forEach(visit)
const manifest='SHA256SUMS.txt'
fs.writeFileSync(manifest,files.map(([file,digest])=>digest+'  '+file).join('\n')+'\n')
fs.mkdirSync('work',{recursive:true})
const build='work/'+archive
execFileSync('tar',['-a','-cf',build,manifest,...files.map(([name])=>name)])
const listed=execFileSync('tar',['-tf',build],{encoding:'utf8'}).trim().split(/\r?\n/)
assert.equal(listed.length,files.length+1)
assert(!listed.includes('.env'))
fs.copyFileSync(build,archive)
console.log('Verified',files.length,'files,',fs.statSync(archive).size,'bytes')
