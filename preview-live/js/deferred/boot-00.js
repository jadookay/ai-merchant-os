
(function(){
  const descriptor=Object.getOwnPropertyDescriptor(Navigator.prototype,'onLine');
  const browserOnline=descriptor&&descriptor.get;
  try{Object.defineProperty(Navigator.prototype,'onLine',{configurable:true,enumerable:true,get:function(){
    try{const native=window.AIBOSX_NATIVE;if(native&&typeof native.isNetworkConnected==='function')return native.isNetworkConnected()===true;}catch(_){}
    try{return browserOnline?browserOnline.call(this):true}catch(_){return true}
  }});}catch(_){}
})();
