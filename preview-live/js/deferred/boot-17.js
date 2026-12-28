
(function(){
 const eye='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
 const eyeOff='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a15.8 15.8 0 0 1-3.1 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.7 10.7 0 0 0 4-.8"/></svg>';
 function paint(button,input){
  const visible=input.type==='text';
  button.innerHTML=visible?eyeOff:eye;
  button.setAttribute('aria-label',visible?'Hide password':'Show password');
  button.setAttribute('title',visible?'Hide password':'Show password');
  button.setAttribute('aria-pressed',visible?'true':'false');
 }
 function refresh(){
  document.querySelectorAll('#authScreen .pw-toggle').forEach(button=>{
   const input=button.parentElement?.querySelector('input');
   if(input)paint(button,input);
  });
 }
 window.togglePassword=function(id,button){
  const input=document.getElementById(id);
  if(!input)return;
  input.type=input.type==='password'?'text':'password';
  if(button)paint(button,input);
 };
 window.addEventListener('aibos:languagechange',refresh);
 refresh();
})();
