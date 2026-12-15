// Exercise UI with a deterministic Web Speech stand-in. Never request microphone access.
import { chromium } from 'playwright-core'
import { env, base, save } from '../../scripts/client.mjs'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1360,height:950}})
 await p.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){this.onresult({results:[[{transcript:'Nhiệt độ phòng ngủ'}]]});this.onend()}
      abort(){}
    }
    window.speechSynthesis.speak=m=>{window.spoken=m.text}
 })
 const auth=await p.request.get(base+'/api/v1/csrf')
 const user=await p.request.post(base+'/api/v1/auth/login',{headers:{'X-CSRF-Token':(await auth.json()).csrf},data:{email:'owner@nest.local',password:env.DEMO_PASSWORD}})
 assert.equal(user.status(),200)
 await p.goto(base)
 await p.getByText('Tiện ích',{exact:true}).click()
 let writes=0
 p.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/chat/messages'))writes++})
 p.once('dialog',d=>d.dismiss())
 await p.getByText('Nhấn để nói',{exact:true}).click()
 const input=p.getByPlaceholder('Xem lại câu đã nhận')
 assert.equal(await input.inputValue(),'')
 p.once('dialog',d=>d.accept())
 await p.getByText('Nhấn để nói',{exact:true}).click()
 assert.equal(await input.inputValue(),'Nhiệt độ phòng ngủ')
 assert.equal(writes,0)
 await p.getByText('Xác nhận gửi',{exact:true}).click()
 await p.locator('#messages').getByText('Nhiệt độ · Phòng ngủ',{exact:false}).waitFor()
 assert.equal(writes,1)
 await p.getByText('Đọc phản hồi cuối').click()
 assert.match(await p.evaluate(()=>window.spoken),/Nhiệt độ/)
 save('speech-stub.json',{realMicrophone:false,noSubmitBeforeConfirmation:true,oneRequest:true,playbackHook:true})
 console.log('Voice controls verified with stub')
}finally{await b.close()}
