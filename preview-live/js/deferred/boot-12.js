
(function(){
 const source=document.querySelector('#dashboard .sheri-launcher .sheri-thumb img');
 if(!source)return;
 document.querySelectorAll('h1,h2,h3,[role="heading"]').forEach(heading=>{
   if(!/shericeri/i.test(heading.textContent||'')||heading.querySelector('.sheri-title-thumb'))return;
   const img=source.cloneNode(true);img.removeAttribute('id');img.className='sheri-title-thumb';img.alt='Shericeri portrait';heading.prepend(img);
 });
})();
