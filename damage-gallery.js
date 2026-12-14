/* Photo gallery per damage mechanism. Photos are kept in this browser only (IndexedDB). */
(function(){
'use strict';
var db;
function open(){return db||(db=new Promise(function(ok,no){
  var q=indexedDB.open('caya-gallery',1);
  q.onupgradeneeded=function(){q.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true}).createIndex('mech','mech');};
  q.onsuccess=function(){ok(q.result);};q.onerror=function(){no(q.error);};
}));}
function run(mode,fn){return open().then(function(d){return new Promise(function(ok,no){
  var t=d.transaction('photos',mode),q=fn(t.objectStore('photos'));
  t.oncomplete=function(){ok(q&&q.result);};t.onerror=t.onabort=function(){no(t.error);};
});});}
function el(tag,css,text){var e=document.createElement(tag);if(css)e.style.cssText=css;if(text)e.textContent=text;return e;}
function zoom(url,caption){
  var o=el('div','position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.9);display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:zoom-out');
  var i=el('img','max-width:94%;max-height:86%');i.src=url;
  o.appendChild(i);o.appendChild(el('div','color:#fff;margin-top:10px',caption));
  o.onclick=function(){o.remove();};document.body.appendChild(o);
}
function fail(box){box.appendChild(el('p','color:#c0392b','Photo could not be saved or loaded in this browser.'));}
function render(box){
  var mech=box.getAttribute('data-gallery');
  run('readonly',function(s){return s.index('mech').getAll(mech);}).then(function(list){
    box.textContent='';
    var grid=el('div','display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-bottom:10px');
    list.forEach(function(p){
      var card=el('figure','margin:0'),url=URL.createObjectURL(p.file);
      var img=el('img','width:100%;height:110px;object-fit:cover;border-radius:8px;cursor:zoom-in');img.src=url;img.alt=p.caption;
      img.onclick=function(){zoom(url,p.caption);};
      var del=el('button','','Delete');del.type='button';del.className='link-btn';
      del.onclick=function(){
        if(del.textContent==='Delete'){del.textContent='Click again to delete';return;}
        run('readwrite',function(s){return s.delete(p.id);}).then(function(){render(box);},function(){fail(box);});
      };
      card.appendChild(img);card.appendChild(el('figcaption','font-size:12px',p.caption));card.appendChild(del);grid.appendChild(card);
    });
    box.appendChild(list.length?grid:el('p','','No photos yet.'));
    var cap=el('input','margin-right:8px');cap.type='text';cap.placeholder='Caption / source (optional)';
    var file=el('input');file.type='file';file.accept='image/*';file.multiple=true;
    file.onchange=function(){
      var files=Array.prototype.slice.call(file.files);
      run('readwrite',function(s){files.forEach(function(f){s.add({mech:mech,file:f,caption:cap.value.trim()||f.name});});}).then(function(){render(box);},function(){fail(box);});
    };
    box.appendChild(cap);box.appendChild(file);
  },function(){fail(box);});
}
new MutationObserver(function(){
  document.querySelectorAll('[data-gallery]:not([data-ready])').forEach(function(b){b.setAttribute('data-ready','1');render(b);});
}).observe(document.body,{childList:true,subtree:true});
})();
