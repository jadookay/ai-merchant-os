
/* Shericeri V14.4 Cross-Platform Voice Bridge
   Platform-neutral contract; native hosts may inject SHERICERI_VOICE_BRIDGE.
   Backward-compatible with the V14.3 Android SHERPA bridges. */
(function(){
  const oldSTT=window.SHERPA_ONNX_STT_BRIDGE;
  const oldTTS=window.SHERPA_ONNX_TTS_BRIDGE;
  const native=window.SHERICERI_VOICE_BRIDGE;
  if(native && typeof native.transcribeBlob==='function' && typeof native.speak==='function'){
    window.SHERICERI_VOICE_BRIDGE=native;
    window.SHERICERI_VOICE_BRIDGE.hasTtsBridge=true;
  } else {
    window.SHERICERI_VOICE_BRIDGE={
      version:'1.0', platform:(navigator.userAgentData?.platform||navigator.platform||'web').toLowerCase(),
      hasTtsBridge:!!oldTTS?.speak,
      capabilities:{stt:!!oldSTT?.transcribeBlob,tts:!!oldTTS?.speak,offline:!!(oldSTT?.transcribeBlob&&oldTTS?.speak)},
      async transcribeBlob(blob,lang){
        if(oldSTT?.transcribeBlob) return oldSTT.transcribeBlob(blob,lang);
        throw new Error('No native/local STT bridge installed');
      },
      async speak(text,lang){
        if(oldTTS?.speak) return oldTTS.speak(text,lang);
        throw new Error('No native/local TTS bridge installed');
      },
      async getStatus(lang){return {ready:!!(oldSTT?.transcribeBlob&&oldTTS?.speak),language:lang||null,platform:this.platform,source:'compatibility'};}
    };
  }
  window.SHERICERI_VOICE_BRIDGE.isReady=async function(lang){
    try{const s=await this.getStatus?.(lang);return !!(s?.ready ?? (this.capabilities?.stt&&this.capabilities?.tts));}catch(_){return !!(this.capabilities?.stt&&this.capabilities?.tts)}
  };
  // Keep legacy names pointing at the normalized contract so existing V14.3 code works.
  if(!window.SHERPA_ONNX_STT_BRIDGE) window.SHERPA_ONNX_STT_BRIDGE={transcribeBlob:(b,l)=>window.SHERICERI_VOICE_BRIDGE.transcribeBlob(b,l)};
  if(!window.SHERPA_ONNX_TTS_BRIDGE) window.SHERPA_ONNX_TTS_BRIDGE={speak:(t,l)=>window.SHERICERI_VOICE_BRIDGE.speak(t,l)};
})();
