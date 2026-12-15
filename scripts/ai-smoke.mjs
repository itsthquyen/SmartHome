import assert from 'node:assert/strict'
import {client,save} from './client.mjs'
const api=await client()
const profile=await api('!/me')
assert(profile.ai,'Spring AI is not active')
const started=Date.now()
const result=await api('/chat/messages','POST',{message:'Nhiệt độ phòng ngủ',sessionId:'smoke',ai:true})
console.log(result)
assert.equal(result.commandId,undefined)
assert.match(result.answer,/Nhiệt độ · Phòng ngủ/)
save('ai-live.json',{...result,durationMs:Date.now()-started,provider:'Qwen2.5-1.5B-Instruct Q4_K_M',writes:0})
