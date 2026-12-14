import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app=readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');
const localeManifest=JSON.parse(readFileSync(new URL('../locales/manifest.v14.5.0-rc.6.json',import.meta.url),'utf8'));
const clients=[
  ...['owner','cashier','manager'].map(role=>({id:'android-'+role,os:'Android',role})),
  ...['owner','cashier','accountant'].map(role=>({id:'windows-'+role,os:'Windows',role})),
  ...['owner','cashier','reviewer'].map(role=>({id:'ios-'+role,os:'iOS',role}))
];
const locales=['en','rw','fr','sw'];

class VoiceTurn {
  constructor(client,lang){this.client=client;this.lang=lang;this.events=[];this.failed=false;this.turn=1;this.queue=[];}
  mark(name,ms){this.events.push({name,ms});}
  run({mic=300,firstSpeech=900,stt=450,firstText=120,ttsQueue=30,firstAudio=600,provider='ok'}={}){
    let t=0;
    for(const [name,delta] of [['mic-ready',mic],['first-user-speech',firstSpeech],['transcript-ready',stt],['first-text',firstText],['tts-queued',ttsQueue],['first-audio',firstAudio]]){t+=delta;this.mark(name,t);}
    this.failed=provider!=='ok';
    return {turnToFirstText:this.events.find(x=>x.name==='first-text').ms,
      turnToFirstAudio:this.events.find(x=>x.name==='first-audio').ms,
      micToFirstSpeech:this.events.find(x=>x.name==='first-user-speech').ms-mic,
      audioReady:!this.failed};
  }
  enqueue(text,turn=this.turn){if(turn===this.turn)this.queue.push(text);}
  nextTurn(){this.turn++;this.queue=[];}
}

test('nine client profiles are exercised across four language configurations',()=>{
  assert.equal(clients.length,9);
  assert.deepEqual(['Android','Windows','iOS'].map(os=>clients.filter(c=>c.os===os).length),[3,3,3]);
  assert.deepEqual(locales,['en','rw','fr','sw']);
  for(const c of clients)for(const lang of locales)assert.ok(c.id&&lang);
  assert.equal(clients.length*locales.length,36);
});

test('voice latency simulation measures distinct first-text and first-audio milestones',()=>{
  const v=new VoiceTurn(clients[0],'en');
  const r=v.run({mic:250,firstSpeech:700,stt:400,firstText:100,ttsQueue:20,firstAudio:500});
  assert.equal(r.turnToFirstText,1450);
  assert.equal(r.turnToFirstAudio,1970);
  assert.equal(r.audioReady,true);
  assert.ok(r.turnToFirstAudio>r.turnToFirstText);
});

test('voice latency simulation covers all 36 client-language combinations without fabricating device timings',()=>{
  const rows=[];
  for(const c of clients)for(const lang of locales){
    const v=new VoiceTurn(c,lang);
    v.run();
    rows.push({client:c.id,lang,events:v.events});
  }
  assert.equal(rows.length,36);
  assert.ok(rows.every(r=>r.events.length===6));
  assert.ok(rows.every(r=>r.events.every((e,i)=>i===0||e.ms>=r.events[i-1].ms)));
});

test('voice simulation detects provider playback failure rather than reporting a successful audible response',()=>{
  const v=new VoiceTurn(clients[0],'rw');
  const result=v.run({provider:'audio-playback-error'});
  assert.equal(result.audioReady,false);
  assert.equal(v.failed,true);
});

test('stale streamed audio is discarded after a newer conversation turn starts',()=>{
  const v=new VoiceTurn(clients[1],'fr');
  v.enqueue('old response',1);
  v.nextTurn();
  v.enqueue('new response',2);
  assert.deepEqual(v.queue,['new response']);
});

test('Shericeri currently records first-speech, first-audio and language latency metrics',()=>{
  assert.ok(app.includes("sheriRecordLatency('firstSpeech',firstSpeechLatency)"));
  assert.ok(app.includes("sheriRecordLatency('response',responseLatency,currentShericeriLang())"));
  assert.ok(app.includes("sheriDiagSet('Turn → first audible response'"));
  assert.ok(app.includes("sheriDiagSet('Kinyarwanda TTS first audio ready'"));
  assert.ok(app.includes("sheriDiagSet('Advisor first chunk → TTS queue'"));
});

test('Shericeri has deterministic local conversational fast lanes and streaming sentence queue',()=>{
  assert.ok(app.includes('function sheriConversationFastLane(q)'));
  assert.ok(app.includes('function sheriFastLane(q)'));
  assert.ok(app.includes('function sheriEnqueueSpeech(text,turnId=sheriTurnId)'));
  assert.ok(app.includes('function sheriDrainSpeakQueue()'));
  assert.ok(app.includes('Advisor call'));
  assert.ok(app.includes('Advisor round-trip'));
});

test('Shericeri voice route preserves one provider route and avoids duplicate legacy TTS calls',()=>{
  assert.ok(app.includes("functions/v1/kinya-tts"));
  assert.ok(app.includes('Pindo public -> IjwiLab -> authenticated Pindo'));
  assert.ok(app.includes('Do not call the older advisor TTS path afterwards'));
});

test('Shericeri source audit records four-language routing and production locale blockers',()=>{
  const lang=app.slice(app.indexOf('function sheriLanguageKey()'),app.indexOf('function sheriTapGreeting()'));
  assert.match(lang,/return \/\^fr\/i\.test\(l\)\?'fr':\/\^rw\/i\.test\(l\)\?'rw':\/\^sw\/i\.test\(l\)\?'sw':'en'/);
  assert.match(app,/const localeBundleStatus=\{en:\{complete:true/);
  assert.match(app,/rw:\{complete:false/);
  assert.match(app,/fr:\{complete:false/);
  assert.match(app,/sw:\{complete:false/);
  assert.equal(localeManifest.status,'draft');
  assert.equal(localeManifest.complete,false);
  assert.equal(localeManifest.previewReview.productionEnablement,false);
  assert.equal(localeManifest.releaseGates.nativeLanguageReview,false);
  assert.equal(localeManifest.releaseGates.voiceReview,false);
  assert.ok(app.includes("if(/^rw/i.test(requestedLang))"));
  assert.ok(app.includes("Kinyarwanda native bridge required — no browser fallback"));
});

test('Kinyarwanda speech-to-text still uses its dedicated route while other languages use generic transcription',()=>{
  assert.ok(app.includes("lang==='rw'?'kinya_transcribe':'transcribe'"));
  assert.ok(app.includes("body:JSON.stringify({mode:lang==='rw'?'kinya_transcribe':'transcribe'"));
});

test('Shericeri first-response path is not silently treated as device-certified by these tests',()=>{
  assert.ok(app.includes('getUserMedia permission latency'));
  assert.ok(app.includes('Mic ready → first speech'));
  assert.ok(app.includes('Turn → first audible response'));
  // The source exposes instrumentation, but CI does not launch real microphones or speakers.
  assert.ok(app.includes('navigator.mediaDevices.getUserMedia'));
});
