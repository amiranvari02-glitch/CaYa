/* Caya shared core: storage, revision-controlled records, forms, modal, backup and generic CRUD lists. */
(function(){
'use strict';
var C={};
window.CayaCore=C;

C.KEYS=['caya-fluids','caya-services','caya-materials','caya-mechanisms','caya-methods','caya-equipment','caya-documents','caya-inspections','caya-screening','caya-references','caya-eqcomponents','caya-comptypes','caya-compmethods','caya-thickness'];
C.controllers=[];

/* ---------- small utilities ---------- */
C.$=function(id){return document.getElementById(id);};
C.isBlank=function(v){return v===null||v===undefined||v==='';};
C.esc=function(s){return String(s===null||s===undefined?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
C.p2=function(n){return String(n).padStart(2,'0');};
C.today=function(){var d=new Date();return d.getFullYear()+'-'+C.p2(d.getMonth()+1)+'-'+C.p2(d.getDate());};
C.str=function(v){if(C.isBlank(v))return null;var s=String(v).trim();return s===''?null:s;};
C.num=function(v){if(C.isBlank(v))return null;var n=Number(v);return isFinite(n)?n:null;};
C.flat=function(sections){return sections.reduce(function(a,s){return a.concat(s.fields);},[]);};
C.nextId=function(prefix,list){var m=0;list.forEach(function(x){var n=parseInt(String(x.id).replace(/\D/g,''),10);if(isFinite(n)&&n>m)m=n;});return prefix+'-'+String(m+1).padStart(3,'0');};
C.bump=function(rev){var n=parseInt(rev,10);return C.p2(isFinite(n)?n+1:2);};
C.byId=function(a,b){return String(a.id).localeCompare(String(b.id),undefined,{numeric:true});};
C.uniq=function(arr){var o={},r=[];arr.forEach(function(x){if(x&&!o[x]){o[x]=1;r.push(x);}});return r.sort();};

/* ---------- storage ---------- */
var memory={};
C.storageOk=true;
try{var tk='__caya_test__';window.localStorage.setItem(tk,'1');window.localStorage.removeItem(tk);}catch(e){C.storageOk=false;}
C.readRaw=function(key){
  if(!C.storageOk)return memory[key]||null;
  try{var raw=window.localStorage.getItem(key);if(raw===null)return null;var a=JSON.parse(raw);return Array.isArray(a)?a:null;}catch(e){return null;}
};
C.writeRaw=function(key,list){
  memory[key]=list;
  if(!C.storageOk)return;
  try{window.localStorage.setItem(key,JSON.stringify(list));}
  catch(e){C.storageOk=false;C.storageProblem();}
};
C.storageProblem=function(){C.notify('This browser is blocking storage, so changes will be lost when you close or reload the page. Use Export data before leaving.','err');};

/* ---------- notifications ---------- */
var msgTimer=null;
C.notify=function(msg,kind){
  var el=C.$('page-message');
  if(!el)return;
  el.className='banner '+(kind||'ok');
  el.textContent=msg;
  el.hidden=false;
  clearTimeout(msgTimer);
  msgTimer=setTimeout(function(){el.hidden=true;},8000);
};

/* ---------- value display ---------- */
C.blankVal=function(f,v){return f.type==='table'?!(v&&v.length):C.isBlank(v);};
C.text=function(f,v){
  if(f.type==='table'){
    if(!v||!v.length)return f.blank!==undefined?f.blank:'No rows';
    return v.map(function(r){return f.cols.map(function(c){return C.isBlank(r[c.key])?'-':String(r[c.key]);}).join(' / ');}).join('; ').slice(0,300);
  }
  if(C.isBlank(v))return f.blank!==undefined?f.blank:'Not reported';
  if(f.type==='ref')return f.refText?f.refText(v):String(v);
  return String(v)+(f.unit?' '+f.unit:'');
};
C.cell=function(f,v){var t=C.text(f,v);return C.blankVal(f,v)?'<span class="nr">'+C.esc(t)+'</span>':C.esc(t);};
C.badge=function(status){return '<span class="status-badge'+(status==='Inactive'?' inactive':'')+'">'+C.esc(status)+'</span>';};

/* ---------- entity: a revision-controlled collection ---------- */
C.Entity=function(cfg){this.cfg=cfg;this.key=cfg.key;this.fields=C.flat(cfg.sections);this.items=[];};
var P=C.Entity.prototype;
P.field=function(key){return this.fields.filter(function(f){return f.key===key;})[0];};
P.label=function(rec){return rec?String(rec[this.cfg.nameKey]||rec.id):'';};
P.norm=function(x){
  var rev=C.str(x.revision)||'01';
  var r={id:String(x.id),status:x.status==='Inactive'?'Inactive':'Active',revision:rev,updated:C.str(x.updated)};
  this.fields.forEach(function(f){
    var v=x[f.key];
    if(f.type==='number')r[f.key]=C.num(v);
    else if(f.type==='table'){
      r[f.key]=(Array.isArray(v)?v:[]).map(function(row){
        var o={},any=false;
        f.cols.forEach(function(c){var cv=c.type==='number'?C.num(row&&row[c.key]):C.str(row&&row[c.key]);o[c.key]=cv;if(cv!==null)any=true;});
        return any?o:null;
      }).filter(Boolean);
    }else r[f.key]=C.str(v);
  });
  r.history=Array.isArray(x.history)&&x.history.length?x.history:[{revision:rev,date:r.updated,note:'Created',changes:[]}];
  return r;
};
P.load=function(){
  var self=this,raw=C.readRaw(this.key);
  if(raw===null&&this.cfg.seed){raw=this.cfg.seed();C.writeRaw(this.key,raw);}
  if(raw&&this.cfg.migrate){
    /* one-time safety copy of the untouched data before any structure migration */
    try{var bk='caya-backup::'+this.key+'::'+(this.cfg.migrateVersion||'v2');if(localStorage.getItem(bk)===null&&localStorage.getItem(this.key)!==null)localStorage.setItem(bk,localStorage.getItem(this.key));}catch(e){}
    var mg=this.cfg.migrate,changed=false;
    raw=raw.map(function(x){if(!x||!x.id)return x;var y=mg(x);if(y!==x)changed=true;return y;});
    if(changed)C.writeRaw(this.key,raw);
  }
  this.items=(raw||[]).filter(function(x){return x&&x.id;}).map(function(x){return self.norm(x);}).sort(C.byId);
  return this;
};
P.save=function(){C.writeRaw(this.key,this.items);};
P.find=function(id){return this.items.filter(function(x){return x.id===id;})[0]||null;};
P.where=function(fn){return this.items.filter(fn);};
P.errors=function(vals,id){
  var self=this,errs=[];
  if(this.cfg.identity)errs=errs.concat(this.cfg.identity(vals,id,this.items)||[]);
  (this.cfg.unique||[]).forEach(function(k){
    if(!(k in vals)||C.isBlank(vals[k]))return;
    var v=String(vals[k]).toLowerCase();
    if(self.items.some(function(x){return x.id!==id&&String(x[k]||'').toLowerCase()===v;}))errs.push(self.field(k).label+' "'+vals[k]+'" already exists.');
  });
  return errs;
};
P.create=function(vals){
  if(this.cfg.prepare)this.cfg.prepare(vals,null);
  var rec={id:C.nextId(this.cfg.prefix,this.items)},d=C.today();
  this.fields.forEach(function(f){var v=vals[f.key];rec[f.key]=v===undefined?(f.type==='table'?[]:null):v;});
  rec.status='Active';rec.revision='01';rec.updated=d;
  rec.history=[{revision:'01',date:d,note:'Created',changes:[]}];
  this.items.push(rec);this.items.sort(C.byId);this.save();
  return rec;
};
P.changes=function(id,vals){
  var self=this,rec=this.find(id),out=[];
  Object.keys(vals).forEach(function(k){
    var f=self.field(k);if(!f)return;
    var a=rec[k],b=vals[k];
    if(f.type==='table'){
      if(JSON.stringify(a||[])!==JSON.stringify(b||[]))out.push({label:f.label,from:C.text(f,a),to:C.text(f,b)});
    }else{
      a=C.isBlank(a)?null:a;b=C.isBlank(b)?null:b;
      if(a!==b)out.push({label:f.label,from:C.text(f,a),to:C.text(f,b)});
    }
  });
  return out;
};
P.update=function(id,vals,reason){
  var rec=this.find(id);
  if(this.cfg.prepare)this.cfg.prepare(vals,rec);
  var ch=this.changes(id,vals);
  if(!ch.length)return null;
  var rev=C.bump(rec.revision),d=C.today();
  Object.keys(vals).forEach(function(k){rec[k]=vals[k];});
  rec.revision=rev;rec.updated=d;
  rec.history.unshift({revision:rev,date:d,note:reason,changes:ch});
  this.save();
  return rec;
};
P.toggle=function(id,reason){
  var rec=this.find(id),to=rec.status==='Active'?'Inactive':'Active',rev=C.bump(rec.revision),d=C.today();
  rec.history.unshift({revision:rev,date:d,note:reason,changes:[{label:'Status',from:rec.status,to:to}]});
  rec.status=to;rec.revision=rev;rec.updated=d;
  this.save();
  return rec;
};

/* ---------- modal ---------- */
var lastFocus=null;
function ensureModal(){
  var m=C.$('modal');
  if(m)return m;
  m=document.createElement('div');
  m.className='modal';m.id='modal';m.setAttribute('aria-hidden','true');
  m.innerHTML='<div class="modal-card" id="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1"></div>';
  document.body.appendChild(m);
  return m;
}
C.openModal=function(html){
  var m=ensureModal(),card=C.$('modal-card');
  if(!m.classList.contains('open'))lastFocus=document.activeElement;
  card.innerHTML=html;
  m.classList.add('open');
  m.setAttribute('aria-hidden','false');
  card.scrollTop=0;
  var first=card.querySelector('input:not([type=hidden]),select,textarea')||card;
  first.focus({preventScroll:true});
};
C.closeModal=function(){
  var m=C.$('modal');
  if(!m)return;
  m.classList.remove('open');
  m.setAttribute('aria-hidden','true');
  C.$('modal-card').innerHTML='';
  C._submit=null;C._fields=null;
  if(lastFocus&&lastFocus.focus&&document.body.contains(lastFocus))lastFocus.focus();
};
C.showErrors=function(errs){
  var box=C.$('form-errors');
  if(!box)return;
  box.hidden=false;
  box.innerHTML=errs.length===1?C.esc(errs[0]):'<ul>'+errs.map(function(e){return '<li>'+C.esc(e)+'</li>';}).join('')+'</ul>';
  box.scrollIntoView({block:'nearest'});
};

/* ---------- form building ---------- */
function rowInputHtml(c,v){
  var attr=' data-col="'+C.esc(c.key)+'"';
  if(c.type==='select'){
    var opts=c.options.map(function(o){return '<option value="'+C.esc(o)+'"'+(o===v?' selected':'')+'>'+C.esc(o)+'</option>';}).join('');
    if(!C.isBlank(v)&&c.options.indexOf(v)<0)opts+='<option value="'+C.esc(v)+'" selected>'+C.esc(v)+'</option>';
    return '<select'+attr+'><option value="">Not reported</option>'+opts+'</select>';
  }
  return '<input'+attr+' type="'+(c.type==='number'?'number" step="any" inputmode="decimal':'text')+'" value="'+C.esc(v)+'"'+(c.type==='number'?'':' maxlength="'+(c.maxLength||80)+'"')+'>';
}
function rowHtml(f,r){
  return '<tr>'+f.cols.map(function(c){return '<td>'+rowInputHtml(c,r?r[c.key]:null)+'</td>';}).join('')+'<td><button type="button" class="link-btn" data-action="row-del">Remove</button></td></tr>';
}
function tableFieldHtml(f,rows){
  var head=f.cols.map(function(c){return '<th>'+C.esc(c.label)+(c.unit?' ('+C.esc(c.unit)+')':'')+'</th>';}).join('')+'<th></th>';
  var body=(rows||[]).map(function(r){return rowHtml(f,r);}).join('');
  return '<div class="field wide"><label>'+C.esc(f.label)+'</label><div class="rows-editor" id="f-'+f.key+'" data-key="'+f.key+'"><table class="mini-table"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table><button type="button" class="secondary-btn" data-action="row-add" data-key="'+f.key+'">+ Add row</button></div>'+(f.hint?'<div class="hint">'+C.esc(f.hint)+'</div>':'')+'</div>';
}
C.fieldHtml=function(f,value){
  if(f.type==='table')return tableFieldHtml(f,value);
  var id='f-'+f.key;
  var label=C.esc(f.label)+(f.unit?' ('+C.esc(f.unit)+')':'')+(f.required?' <span class="req" aria-hidden="true">*</span>':'');
  var hintId=f.hint?id+'-hint':'';
  var desc=hintId?' aria-describedby="'+hintId+'"':'';
  var req=f.required?' aria-required="true"':'';
  var input;
  if(f.type==='textarea'){
    input='<textarea id="'+id+'" rows="'+(f.rows||3)+'" maxlength="'+(f.maxLength||1000)+'"'+desc+'>'+C.esc(value)+'</textarea>';
  }else if(f.type==='number'){
    input='<input id="'+id+'" type="number" step="any" inputmode="decimal" value="'+C.esc(value)+'"'+desc+'>';
  }else if(f.type==='date'){
    input='<input id="'+id+'" type="date" value="'+C.esc(value)+'"'+req+desc+'>';
  }else if(f.type==='text'){
    input='<input id="'+id+'" type="text" maxlength="'+(f.maxLength||120)+'" value="'+C.esc(value)+'"'+req+desc+'>';
  }else{
    var opts,first;
    if(f.type==='ref'){opts=f.refs(value);first=f.required?'Select...':'Not reported';}
    else{opts=f.options.map(function(o){return {v:o,t:o};});first=f.required?'Select...':'Not reported';
      if(!C.isBlank(value)&&f.options.indexOf(value)<0)opts.push({v:value,t:value});}
    input='<select id="'+id+'"'+req+desc+'><option value="">'+C.esc(first)+'</option>'+opts.map(function(o){return '<option value="'+C.esc(o.v)+'"'+(o.v===value?' selected':'')+'>'+C.esc(o.t)+'</option>';}).join('')+'</select>';
  }
  return '<div class="field'+(f.wide?' wide':'')+'"><label for="'+id+'">'+label+'</label>'+input+(f.hint?'<div class="hint" id="'+hintId+'">'+C.esc(f.hint)+'</div>':'')+'</div>';
};
C.sectionsHtml=function(sections,rec){
  return sections.map(function(s){
    return '<h4>'+C.esc(s.title)+'</h4>'+(s.note?'<p class="section-note">'+C.esc(s.note)+'</p>':'')+'<div class="modal-grid">'+s.fields.filter(function(f){return !f.hidden;}).map(function(f){return C.fieldHtml(f,rec?rec[f.key]:null);}).join('')+'</div>';
  }).join('');
};
C.collect=function(sections){
  var vals={},errs=[];
  C.flat(sections).filter(function(f){return !f.hidden;}).forEach(function(f){
    if(f.type==='table'){
      var ed=C.$('f-'+f.key),rows=[];
      if(ed)[].slice.call(ed.querySelectorAll('tbody tr')).forEach(function(tr){
        var row={},any=false;
        f.cols.forEach(function(c){
          var inp=tr.querySelector('[data-col="'+c.key+'"]'),raw=inp?String(inp.value).trim():'';
          if(raw===''){row[c.key]=null;return;}
          any=true;
          if(c.type==='number'){var n=Number(raw);if(!isFinite(n)){errs.push(f.label+': '+c.label+' must be a number.');row[c.key]=null;}else row[c.key]=n;}
          else row[c.key]=raw;
        });
        if(any)rows.push(row);
      });
      vals[f.key]=rows;
      return;
    }
    var el=C.$('f-'+f.key),raw=el?String(el.value).trim():'';
    if(f.type==='number'){
      if(raw===''){vals[f.key]=null;return;}
      var n2=Number(raw);
      if(!isFinite(n2)){errs.push(f.label+' must be a number.');return;}
      if((f.min!==undefined&&n2<f.min)||(f.max!==undefined&&n2>f.max)){errs.push(f.label+' must be between '+f.min+' and '+f.max+(f.unit?' '+f.unit:'')+'.');return;}
      vals[f.key]=n2;
    }else{
      vals[f.key]=raw===''?null:raw;
      if(f.required&&raw==='')errs.push(f.label+' is required.');
    }
  });
  return {vals:vals,errs:errs};
};

/* open a create/edit form. o: {title, sub, sections, values, mode, revision, validate(vals), isChanged(vals), onSave(vals, reason)} */
C.openForm=function(o){
  var mode=o.mode||'create';
  C._fields=C.flat(o.sections);
  var sub=o.sub||(mode==='create'?'Fields marked * are required.':'Current revision: '+o.revision+'. Fields marked * are required.');
  var revBox=mode==='edit'?'<div class="revision-box"><p>Saving changes creates Revision '+C.esc(C.bump(o.revision))+'. Revision '+C.esc(o.revision)+' stays in the history.</p><div class="field"><label for="f-reason">Reason for change <span class="req" aria-hidden="true">*</span></label><textarea id="f-reason" rows="2" maxlength="300" aria-required="true"></textarea></div></div>':'';
  C._submit=function(){
    var c=C.collect(o.sections),vals=c.vals,errs=c.errs.slice();
    if(o.validate)errs=errs.concat(o.validate(vals)||[]);
    if(errs.length){C.showErrors(errs);return;}
    var reason='';
    if(mode==='edit'){
      if(o.isChanged&&!o.isChanged(vals)){C.closeModal();C.notify('No changes were made.','ok');return;}
      reason=String(C.$('f-reason').value).trim();
      if(!reason){C.showErrors(['Reason for change is required.']);return;}
    }
    var r=o.onSave(vals,reason);
    if(r&&r.length){C.showErrors(r);return;}
    C.closeModal();
  };
  C.openModal('<h2 id="modal-title">'+C.esc(o.title)+'</h2><p class="modal-sub">'+C.esc(sub)+'</p><form id="modal-form" novalidate><div class="form-error" id="form-errors" role="alert" hidden></div>'+C.sectionsHtml(o.sections,o.values)+revBox+'<div class="actions"><button class="secondary-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">'+C.esc(o.submitLabel||(mode==='create'?'Create':'Save changes'))+'</button></div></form>');
};
/* ask for a reason (deactivate / reactivate) */
C.openReason=function(o){
  C._fields=[];
  C._submit=function(){
    var reason=String(C.$('f-reason').value).trim();
    if(!reason){C.showErrors(['Reason is required.']);return;}
    o.onConfirm(reason);
    C.closeModal();
  };
  C.openModal('<h2 id="modal-title">'+C.esc(o.title)+'</h2><p class="modal-sub">'+C.esc(o.sub||'')+'</p>'+(o.warnHtml||'')+'<form id="modal-form" novalidate><div class="form-error" id="form-errors" role="alert" hidden></div><div class="field"><label for="f-reason">Reason <span class="req" aria-hidden="true">*</span></label><textarea id="f-reason" rows="3" maxlength="300" aria-required="true"></textarea></div><div class="actions"><button class="secondary-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="submit">'+C.esc(o.verb)+'</button></div></form>');
};

/* ---------- read-only views ---------- */
C.kvHtml=function(sections,rec){
  return sections.map(function(s){
    return '<h4>'+C.esc(s.title)+'</h4><dl class="kv-grid">'+s.fields.map(function(f){
      if(f.type==='table'){
        var rows=rec[f.key]||[];
        var inner=rows.length?'<table class="mini-table"><thead><tr>'+f.cols.map(function(c){return '<th>'+C.esc(c.label)+(c.unit?' ('+C.esc(c.unit)+')':'')+'</th>';}).join('')+'</tr></thead><tbody>'+rows.map(function(r){return '<tr>'+f.cols.map(function(c){return '<td>'+(C.isBlank(r[c.key])?'<span class="nr">Not entered</span>':C.esc(r[c.key]))+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table>':'<span class="nr">No rows entered</span>';
        return '<div class="wide"><dt>'+C.esc(f.label)+'</dt><dd>'+inner+'</dd></div>';
      }
      var wide=(f.wide||f.type==='textarea')?' class="wide"':'';
      return '<div'+wide+'><dt>'+C.esc(f.label)+'</dt><dd>'+C.cell(f,rec[f.key])+'</dd></div>';
    }).join('')+'</dl>';
  }).join('');
};
C.historyHtml=function(h){
  return '<h4>Revision history</h4><div class="table-wrap"><table class="mini-table"><thead><tr><th>Revision</th><th>Date</th><th>Reason and changes</th></tr></thead><tbody>'+
  h.map(function(e){
    var ch=(e.changes&&e.changes.length)?'<ul class="chg">'+e.changes.map(function(c){return '<li>'+C.esc(c.label)+': '+C.esc(c.from)+' &rarr; '+C.esc(c.to)+'</li>';}).join('')+'</ul>':'';
    return '<tr><td>Rev. '+C.esc(e.revision)+'</td><td>'+C.esc(e.date||'-')+'</td><td>'+C.esc(e.note||'')+ch+'</td></tr>';
  }).join('')+'</tbody></table></div>';
};
C.metaHtml=function(rec,extra){
  return '<div class="meta"><span>'+C.esc(rec.id)+'</span><span>Rev. '+C.esc(rec.revision)+'</span><span>'+C.esc(rec.status)+'</span><span>Updated '+C.esc(rec.updated||'-')+'</span>'+(extra||'')+'</div>';
};

/* ---------- generic CRUD controller ----------
cfg: {name, entity, noun, sections, formSections, viewSections, container, columns:[{label,render(rec)}],
      filters:[{label, options(), match(rec,val)}], statusFilter, search(rec), title(rec), viewExtra(rec), validate(vals,id),
      onChange(), emptyText, addLabel, sort(a,b)} */
C.crud=function(cfg){
  var ent=cfg.entity,name=cfg.name,ctrl={cfg:cfg};
  var esc=C.esc;
  ctrl.addButtonHtml=function(){return '<button class="primary-btn" type="button" data-action="'+name+'-add">'+esc(cfg.addLabel||('+ Add '+cfg.noun))+'</button>';};
  ctrl.rowActions=function(rec){
    return '<div class="row-actions"><button class="link-btn" type="button" data-action="'+name+'-view" data-id="'+esc(rec.id)+'">View</button><button class="link-btn" type="button" data-action="'+name+'-edit" data-id="'+esc(rec.id)+'">Edit</button><button class="link-btn" type="button" data-action="'+name+'-toggle" data-id="'+esc(rec.id)+'">'+(rec.status==='Active'?'Deactivate':'Reactivate')+'</button></div>';
  };
  var filters=cfg.filters||[];
  ctrl.mount=function(){
    var el=cfg.container;
    if(!el)return;
    var cols=['minmax(200px,2fr)'].concat(filters.map(function(){return 'minmax(120px,1fr)';}));
    if(cfg.statusFilter!==false)cols.push('minmax(110px,150px)');
    var html='<div class="toolbar-grid" style="grid-template-columns:'+cols.join(' ')+'"><input id="'+name+'-search" class="search-input" type="search" placeholder="'+esc(cfg.searchPlaceholder||'Search...')+'" aria-label="Search">';
    filters.forEach(function(f,i){html+='<select id="'+name+'-flt-'+i+'" class="filter-select" aria-label="'+esc(f.label)+'"></select>';});
    if(cfg.statusFilter!==false)html+='<select id="'+name+'-status" class="filter-select" aria-label="Filter by status"><option value="">All Statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select>';
    html+='</div><div id="'+name+'-list"></div><p class="count" id="'+name+'-count"></p>';
    el.innerHTML=html;
    ctrl.refreshFilters();
    ctrl.renderRows();
  };
  ctrl.refreshFilters=function(){
    filters.forEach(function(f,i){
      var el=C.$(name+'-flt-'+i);if(!el)return;
      var cur=el.value;
      el.innerHTML='<option value="">'+esc(f.label)+'</option>'+f.options().map(function(o){return '<option value="'+esc(o)+'">'+esc(o)+'</option>';}).join('');
      el.value=cur;if(el.value!==cur)el.value='';
    });
  };
  ctrl.rows=function(){
    var q=(C.$(name+'-search')?C.$(name+'-search').value:'').trim().toLowerCase();
    var st=C.$(name+'-status')?C.$(name+'-status').value:'';
    return ent.items.filter(function(rec){
      if(st&&rec.status!==st)return false;
      for(var i=0;i<filters.length;i++){var v=C.$(name+'-flt-'+i)?C.$(name+'-flt-'+i).value:'';if(v&&!filters[i].match(rec,v))return false;}
      if(!q)return true;
      return String(cfg.search?cfg.search(rec):rec.id).toLowerCase().indexOf(q)>=0;
    }).sort(cfg.sort||C.byId);
  };
  ctrl.renderRows=function(){
    var el=C.$(name+'-list');if(!el)return;
    var rows=ctrl.rows();
    if(!rows.length){
      el.innerHTML='<div class="empty-state">'+esc(ent.items.length?'No records match the search or filters.':(cfg.emptyText||'No records yet.'))+'</div>';
    }else{
      el.innerHTML='<div class="table-wrap"><table class="data-table equipment-table"><thead><tr>'+cfg.columns.map(function(c){return '<th>'+esc(c.label)+'</th>';}).join('')+(cfg.compact?'':'<th>Status</th><th>Revision</th>')+'<th>Actions</th></tr></thead><tbody>'+
        rows.map(function(rec){return '<tr>'+cfg.columns.map(function(c){return '<td>'+c.render(rec)+'</td>';}).join('')+(cfg.compact?'':'<td>'+C.badge(rec.status)+'</td><td>Rev. '+esc(rec.revision)+'</td>')+'<td>'+ctrl.rowActions(rec)+'</td></tr>';}).join('')+'</tbody></table></div>';
    }
    var cnt=C.$(name+'-count');
    if(cnt)cnt.textContent='Showing '+rows.length+' of '+ent.items.length+' records';
  };
  ctrl.refresh=function(){ctrl.refreshFilters();ctrl.renderRows();if(cfg.onChange)cfg.onChange();};
  function formSections(){return cfg.formSections||cfg.sections;}
  ctrl.openAdd=function(o){
    o=o||{};
    C.openForm({title:'Create '+cfg.noun,sections:o.sections||formSections(),values:o.defaults||cfg.addDefaults||null,mode:'create',submitLabel:'Create '+cfg.noun,
      validate:function(vals){var m=Object.assign({},o.preset||{},vals);return ent.errors(m,null).concat(cfg.validate?cfg.validate(m,null)||[]:[]);},
      onSave:function(vals){var rec=ent.create(Object.assign({},o.preset||{},vals));ctrl.refresh();C.notify(cfg.noun+' '+rec.id+' created.','ok');if(cfg.onCreated)cfg.onCreated(rec);}});
  };
  ctrl.openEdit=function(id,sections){
    var rec=ent.find(id);if(!rec)return;
    C.openForm({title:'Edit '+cfg.noun+' '+rec.id,sections:sections||formSections(),values:rec,mode:'edit',revision:rec.revision,
      validate:function(vals){return ent.errors(vals,id).concat(cfg.validate?cfg.validate(Object.assign({},rec,vals),id)||[]:[]);},
      isChanged:function(vals){return ent.changes(id,vals).length>0;},
      onSave:function(vals,reason){ent.update(id,vals,reason);ctrl.refresh();C.notify(cfg.noun+' '+rec.id+' updated to Revision '+rec.revision+'.','ok');}});
  };
  ctrl.openToggle=function(id){
    var rec=ent.find(id);if(!rec)return;
    var deact=rec.status==='Active',verb=deact?'Deactivate':'Reactivate';
    C.openReason({title:verb+' '+cfg.noun.toLowerCase()+' '+rec.id,sub:ent.label(rec)+'. Records are never deleted. This creates Revision '+C.bump(rec.revision)+' and the change is kept in the history.',warnHtml:cfg.toggleWarn?cfg.toggleWarn(rec,deact):'',verb:verb+' '+cfg.noun.toLowerCase(),
      onConfirm:function(reason){ent.toggle(id,reason);ctrl.refresh();C.notify(cfg.noun+' '+rec.id+' is now '+rec.status.toLowerCase()+' (Revision '+rec.revision+').','ok');}});
  };
  ctrl.openView=function(id){
    var rec=ent.find(id);if(!rec)return;
    var html='<h2 id="modal-title">'+esc(cfg.title?cfg.title(rec):ent.label(rec))+'</h2>'+C.metaHtml(rec,cfg.metaExtra?cfg.metaExtra(rec):'')+C.kvHtml(cfg.viewSections||cfg.sections,rec)+(cfg.viewExtra?cfg.viewExtra(rec):'')+C.historyHtml(rec.history)+
      '<div class="actions"><button class="secondary-btn" type="button" data-action="close-modal">Close</button><button class="primary-btn" type="button" data-action="'+name+'-edit" data-id="'+esc(rec.id)+'">Edit</button></div>';
    C.openModal(html);
  };
  ctrl.handle=function(action,id){
    if(action.indexOf(name+'-')!==0)return false;
    var a=action.slice(name.length+1);
    if(a==='add'){ctrl.openAdd();return true;}
    if(a==='view'){ctrl.openView(id);return true;}
    if(a==='edit'){ctrl.openEdit(id);return true;}
    if(a==='toggle'){ctrl.openToggle(id);return true;}
    return false;
  };
  C.controllers.push(ctrl);
  return ctrl;
};

/* ---------- backup ---------- */
C.backupButtonsHtml=function(){return '<button class="secondary-btn" type="button" data-action="export">Export data</button><button class="secondary-btn" type="button" data-action="import">Import data</button><input type="file" id="import-file" accept="application/json,.json" hidden>';};
C.backupBarHtml=function(){return '<div class="page-actions">'+C.backupButtonsHtml()+'</div>';};
C.exportAll=function(){
  var cols={},nF=0;
  C.KEYS.forEach(function(k){var l=C.readRaw(k);if(l){cols[k]=l;nF+=l.length;}});
  var data={app:'caya',type:'backup',version:2,exportedAt:new Date().toISOString(),collections:cols};
  var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  var url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='caya-data-backup-'+C.today()+'.json';
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(url);},1000);
  C.notify('Exported '+nF+' records from '+Object.keys(cols).length+' collections.','ok');
};
C.parseBackup=function(txt){
  var d;
  try{d=JSON.parse(txt);}catch(e){throw new Error('The file is not valid JSON.');}
  var cols;
  if(d&&d.collections&&typeof d.collections==='object')cols=d.collections;
  else if(d&&Array.isArray(d.fluids)&&Array.isArray(d.services))cols={'caya-fluids':d.fluids,'caya-services':d.services};
  else throw new Error('This is not a Caya export file.');
  var out={},n=0;
  Object.keys(cols).forEach(function(k){
    if(C.KEYS.indexOf(k)<0)return;
    var list=cols[k];
    if(!Array.isArray(list))throw new Error('Collection '+k+' is not a list.');
    var seen={};
    list.forEach(function(x){
      if(!x||typeof x!=='object'||typeof x.id!=='string'||!x.id.trim())throw new Error('A record in '+k+' has a missing ID.');
      if(seen[x.id])throw new Error('The ID '+x.id+' appears more than once in '+k+'.');
      seen[x.id]=true;n++;
    });
    out[k]=list;
  });
  if(!Object.keys(out).length)throw new Error('The file contains no Caya data.');
  return {cols:out,count:n};
};
C.importFile=function(file,done){
  var reader=new FileReader();
  reader.onerror=function(){C.notify('The file could not be read.','err');};
  reader.onload=function(){
    var r;
    try{r=C.parseBackup(String(reader.result));}catch(e){C.notify(e.message,'err');return;}
    var names=Object.keys(r.cols).map(function(k){return k.replace('caya-','');}).join(', ');
    if(!window.confirm('Import '+r.count+' records? This replaces all data stored in this browser for: '+names+'.'))return;
    Object.keys(r.cols).forEach(function(k){C.writeRaw(k,r.cols[k]);});
    if(done)done();
    C.notify('Imported '+r.count+' records.','ok');
  };
  reader.readAsText(file);
};

/* ---------- page shell ---------- */
var NAV=[
  {id:'dashboard',href:'index.html?v=10',icon:'⌂',label:'Dashboard'},
  {group:'ENGINEERING DATA'},
  {id:'equipment',href:'equipment.html?v=10',icon:'▣',label:'Asset'},
  {id:'components',href:'components.html?v=10',icon:'◫',label:'Components'},
  {id:'services',href:'services.html?v=10',icon:'≋',label:'Services &amp; Fluids'},
  {id:'materials',href:'materials.html?v=10',icon:'◆',label:'Materials'},
  {id:'damage',href:'damage.html?v=10',icon:'△',label:'Damage Mechanisms'},
  {id:'methods',href:'methods.html?v=10',icon:'◎',label:'Inspection Methods'},
  {id:'references',href:'reference-register.html?v=10',icon:'▤',label:'Engineering References'},
  {group:'INTEGRITY'},
  {id:'inspection',href:'index.html?v=10#inspection',icon:'✓',label:'Inspection'},
  {id:'corrosion',href:'index.html?v=10#corrosion',icon:'◒',label:'Corrosion'},
  {id:'rbi',href:'index.html?v=10#rbi',icon:'◈',label:'RBI'},
  {id:'ffs',href:'index.html?v=10#ffs',icon:'◇',label:'FFS'},
  {id:'iow',href:'index.html?v=10#iow',icon:'↕',label:'IOW'},
  {group:'SYSTEM'},
  {id:'calculation',href:'index.html?v=10#calculation',icon:'Σ',label:'Calculation'},
  {id:'workflow',href:'index.html?v=10#workflow',icon:'⇄',label:'Workflow'},
  {id:'documents',href:'index.html?v=10#documents',icon:'▧',label:'Documents'},
  {id:'administration',href:'index.html?v=10#administration',icon:'⚙',label:'Administration'}
];
var installed=false;
C.shell=function(o){
  var nav=NAV.map(function(n){
    if(n.group)return '<div class="nav-group">'+n.group+'</div>';
    return '<a class="nav-item'+(n.id===o.active?' active':'')+'" href="'+n.href+'"><span class="nav-icon">'+n.icon+'</span>'+n.label+'</a>';
  }).join('');
  document.body.innerHTML='<div class="app-shell"><aside class="sidebar"><div class="brand"><div class="brand-mark">C</div><div><strong>CAYA</strong><span>Asset Integrity</span></div></div><div class="sidebar-caption">CSAS v1.0 • MVP</div><nav aria-label="Main navigation">'+nav+'</nav></aside>'+
    '<main class="main-content"><header class="topbar"><div><span class="eyebrow">ASSET INTEGRITY MANAGEMENT</span><h1>'+C.esc(o.title)+'</h1></div><div class="topbar-actions"><span class="environment">DEVELOPMENT</span><span class="topbar-status"><span class="status-dot"></span>Caya MVP</span></div></header>'+
    '<section class="content"><div class="page-panel"><div class="notice" id="storage-notice">Development mode: records are saved in this browser only. Use Export data to keep a backup or to move the data to another computer.</div><div class="banner" id="page-message" role="status" hidden></div><div id="view"></div></div></section>'+
    '<footer class="footer">Caya • Asset Integrity Management Platform • CSAS Version 1.0</footer></main></div>';
  if(!C.storageOk){var n=C.$('storage-notice');n.className='notice warn';n.textContent='This browser is blocking storage, so changes will be lost when you close or reload the page. Use Export data before leaving.';}
  install();
  return C.$('view');
};
function install(){
  if(installed)return;
  installed=true;
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-action]');
    if(!b)return;
    var a=b.dataset.action,id=b.dataset.id;
    if(a==='close-modal'){C.closeModal();return;}
    if(a==='export'){C.exportAll();return;}
    if(a==='import'){C.$('import-file').click();return;}
    if(a==='row-add'){
      var f=(C._fields||[]).filter(function(x){return x.key===b.dataset.key;})[0];
      var ed=C.$('f-'+b.dataset.key);
      if(f&&ed){ed.querySelector('tbody').insertAdjacentHTML('beforeend',rowHtml(f,null));var last=ed.querySelector('tbody tr:last-child input,tbody tr:last-child select');if(last)last.focus();}
      return;
    }
    if(a==='row-del'){var tr=b.closest('tr');if(tr)tr.parentNode.removeChild(tr);return;}
    for(var i=0;i<C.controllers.length;i++){if(C.controllers[i].handle(a,id))return;}
    if(C.onAction)C.onAction(a,id,b);
  });
  document.addEventListener('submit',function(e){
    if(!e.target||e.target.id!=='modal-form')return;
    e.preventDefault();
    if(C._submit)C._submit();
  });
  function onFilter(e){
    var id=e.target.id||'';
    C.controllers.forEach(function(c){var n=c.cfg.name;if(c.cfg.container&&(id===n+'-search'||id===n+'-status'||id.indexOf(n+'-flt-')===0))c.renderRows();});
  }
  document.addEventListener('input',onFilter);
  document.addEventListener('change',function(e){
    onFilter(e);
    if(e.target.id==='import-file'){var file=e.target.files&&e.target.files[0];if(file)C.importFile(file,function(){window.location.reload();});e.target.value='';}
  });
  document.addEventListener('keydown',function(e){
    var m=C.$('modal');
    if(!m||!m.classList.contains('open'))return;
    if(e.key==='Escape'){C.closeModal();return;}
    if(e.key!=='Tab')return;
    var items=[].slice.call(C.$('modal-card').querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])'));
    if(!items.length)return;
    var first=items[0],last=items[items.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
  window.addEventListener('storage',function(e){if(C.KEYS.indexOf(e.key)>=0&&C.onStorage)C.onStorage();});
}
})();
