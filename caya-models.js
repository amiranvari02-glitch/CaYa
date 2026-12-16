/* Caya data models: field definitions, seed (sample) data and cross references. Requires caya-core.js */
(function(){
'use strict';
var C=window.CayaCore,M={};
window.CayaModels=M;
var d=C.today();

var YESNO=['Yes','No'];
var LEVELS=['Not expected','Low','Medium','High'];
M.lists={
  families:['Carbon Steel','Low Alloy Steel','Stainless Steel','Duplex Stainless Steel','Nickel Alloy','Other'],
  forms:['Plate','Pipe','Tube','Forging','Casting','Bar','Fitting','Bolting','Other'],
  /* asset type drives which components the Component Library offers (add one line to extend) */
  assetClasses:['Fixed Static','Piping','Rotating Equipment'],
  designCodes:['ASME VIII Div.1','ASME VIII Div.2','ASME B31.3','TEMA','API 650','API 620','API 610','API 618'],
  eqTypes:['Vessel','Tower / Column','Exchanger','Reactor','Tank','Piping','Pump','Compressor','Furnace / Heater','Other'],
  insulation:['None','Hot insulated','Cold insulated','Personnel protection'],
  conditions:['In Service','Inspection Due','Standby','Out of Service','Decommissioned'],
  rbi:['Low','Medium','Medium High','High'],
  phases:['Liquid','Vapor','Two-phase','Slurry'],
  docTypes:['Data Sheet','P&ID','PFD','Design Document','Thickness Map','Inspection Map','Inspection Report','Material Certificate','Other'],
  docFormats:['PDF','XLSX','JPG / PNG','DWG','PDF / XLSX','Other'],
  access:['Restricted','Internal','Public'],
  severity:['Low','Medium','High'],
  disposition:['No action','Monitor','Re-inspect','Repair','Engineering assessment','FFS required']
};
M.coreDocTypes=['Data Sheet','P&ID','PFD','Design Document','Thickness Map','Inspection Map','Inspection Report','Material Certificate'];

/* ---------- services (owned by services.html): read-only helpers ---------- */
M.serviceList=function(){return (C.readRaw('caya-services')||[]).filter(function(x){return x&&x.id;});};
M.serviceName=function(id){var s=M.serviceList().filter(function(x){return x.id===id;})[0];return s?s.name:null;};

function refOptions(ent,textFn){
  return function(current){
    return ent.items.filter(function(x){return x.status==='Active'||x.id===current;}).map(function(x){return {v:x.id,t:textFn(x)+(x.status==='Inactive'?' - inactive':'')};});
  };
}
function refTextFn(ent,textFn){return function(v){var x=ent.find(v);return x?textFn(x):v+' (not found)';};}

/* ---------- materials ---------- */
/* Material identity: type + standard + grade + product form + heat treatment. IDs never change. */
function matKey(v){return [v.family,v.standard,v.grade,v.productForm,v.heatTreatment].map(function(x){return String(x||'').trim().toLowerCase().replace(/\s+/g,' ');}).join('|');}
function splitStandardGrade(s){
  var t=String(s||'').trim().split(/\s+/),i=-1,k;
  for(k=0;k<t.length;k++){if(/\d/.test(t[k])){i=k;break;}}
  if(i<0||i===t.length-1)return {standard:String(s||'').trim()||null,grade:null};
  return {standard:t.slice(0,i+1).join(' '),grade:t.slice(i+1).join(' ')};
}
M.materials=new C.Entity({key:'caya-materials',prefix:'MAT',noun:'Material',nameKey:'title',migrateVersion:'v2-identity',
  migrate:function(x){
    if('standard' in x)return x;
    var y=Object.assign({},x),p=splitStandardGrade(x.standardGrade);
    y.standard=p.standard;y.grade=p.grade;
    y.history=(x.history||[]).slice();
    y.history.unshift({revision:x.revision||'01',date:C.today(),note:'Structure update: Standard and Grade separated from the legacy text'+(p.grade?'.':'. Grade could not be read automatically: open the record and enter it.'),changes:[]});
    return y;
  },
  identity:function(v,id,items){
    if(!v.family||!v.standard||!v.grade||!v.productForm)return [];
    var k=matKey(v),dup=items.filter(function(x){return x.id!==id&&matKey(x)===k;})[0];
    return dup?['A material with the same type, standard, grade, product form and heat treatment already exists ('+dup.id+').']:[];
  },
  prepare:function(v,rec){
    var r=Object.assign({},rec||{},v);
    v.standardGrade=[r.standard,r.grade].filter(Boolean).join(' ')||(rec&&rec.standardGrade)||null;
    if(C.isBlank(r.title))v.title=[r.family,v.standardGrade].filter(Boolean).join(' - ');
  },
  sections:[
    {title:'Material identity',fields:[
      {key:'family',label:'Material type',type:'select',options:M.lists.families,required:true},
      {key:'standard',label:'Material standard',type:'text',required:true,maxLength:60,hint:'For example ASTM A516.'},
      {key:'grade',label:'Grade',type:'text',required:true,maxLength:60,hint:'For example Grade 70, Gr.B or TP316L.'},
      {key:'productForm',label:'Product form',type:'select',options:M.lists.forms,required:true},
      {key:'heatTreatment',label:'Heat treatment / condition',type:'text',maxLength:80,hint:'Optional. Enter it where it distinguishes the material.'},
      {key:'title',label:'Description (optional)',type:'text',maxLength:80,hint:'Left empty, it is filled from type, standard and grade.'},
      {key:'standardGrade',label:'Standard / Grade (combined)',type:'text',hidden:true},
      {key:'uns',label:'UNS',type:'text',maxLength:40},
      {key:'productSpec',label:'Product specification',type:'text',maxLength:80},
      {key:'thicknessRange',label:'Thickness range',type:'text',maxLength:80}
    ]},
    {title:'Temperature limit',fields:[
      {key:'tempLimitMin',label:'Minimum temperature',unit:'°C',type:'number',min:-273.15,max:2000},
      {key:'tempLimitMax',label:'Maximum temperature',unit:'°C',type:'number',min:-273.15,max:2000},
      {key:'tempLimitSource',label:'Limit source',type:'text',maxLength:80,wide:true,hint:'For example ASME II-D.'}
    ]},
    {title:'Engineering properties',note:'Leave a field empty if it is not entered. Values must come from your controlled standards or certificates.',fields:[
      {key:'density',label:'Density',unit:'kg/m³',type:'number',min:0,max:30000},
      {key:'yieldStrength',label:'Yield strength',unit:'MPa',type:'number',min:0,max:5000},
      {key:'tensileStrength',label:'Tensile strength',unit:'MPa',type:'number',min:0,max:5000},
      {key:'elasticModulus',label:'Elastic modulus',unit:'GPa',type:'number',min:0,max:1000},
      {key:'thermalExpansion',label:'Thermal expansion',unit:'µm/m·°C',type:'number',min:0,max:100},
      {key:'hardness',label:'Hardness',type:'text',maxLength:60},
      {key:'impactRequirement',label:'Toughness / impact requirement',type:'text',maxLength:120,wide:true},
      {key:'corrosionAllowance',label:'Corrosion allowance',unit:'mm',type:'number',min:0,max:100},
      {key:'pmi',label:'PMI',type:'select',options:['Required','Not required']},
      {key:'chemistry',label:'Chemistry',type:'textarea',wide:true,maxLength:500},
      {key:'weldability',label:'Weldability notes',type:'textarea',wide:true,maxLength:500}
    ]},
    {title:'Allowable stress vs. temperature',fields:[
      {key:'stressTable',label:'Allowable stress table',type:'table',hint:'Enter values from your licensed ASME Section II-D. Mark a row Controlled only after you have verified it against the source.',
        cols:[{key:'designCode',label:'Design code',type:'select',options:M.lists.designCodes},{key:'edition',label:'Edition / year',type:'text'},{key:'temp',label:'Temperature',unit:'°C',type:'number'},{key:'stress',label:'Allowable stress',unit:'MPa',type:'number'},{key:'source',label:'Source',type:'text'},{key:'status',label:'Status',type:'select',options:['Controlled','Unverified']}]}
    ]},
    {title:'Source and notes',fields:[
      {key:'sourceDocument',label:'Source document',type:'text',maxLength:120,wide:true},
      {key:'notes',label:'Notes',type:'textarea',wide:true,maxLength:500,blank:'—'}
    ]}
  ],
  seed:function(){
    function m(id,title,grade,form,family,ht,notes,extra){return Object.assign({id:id,title:title,standardGrade:grade,productForm:form,family:family,heatTreatment:ht,tempLimitSource:'ASME II-D',notes:notes,status:'Active',revision:'01',updated:d},extra||{});}
    return [
      m('MAT-001','Carbon Steel','ASTM A516 Gr.70','Plate','Carbon Steel','Normalized','Pressure vessel plate',{stressTable:[{temp:20,stress:null,source:'ASME II-D',status:'Unverified'},{temp:100,stress:null,source:'ASME II-D',status:'Unverified'},{temp:200,stress:null,source:'ASME II-D',status:'Unverified'}]}),
      m('MAT-002','Low Alloy Steel','ASTM A387 Gr.11 Cl.2','Plate','Low Alloy Steel','Normalized','Cr-Mo'),
      m('MAT-003','Austenitic SS','ASTM A240 TP316L','Plate','Stainless Steel','Solution Annealed','Mo-bearing'),
      m('MAT-004','Carbon Steel Pipe','ASTM A106 Gr.B','Pipe','Carbon Steel','Seamless','Process piping'),
      m('MAT-005','Tube','ASTM A179','Tube','Carbon Steel','Seamless','Heat exchanger tube')
    ];
  }
});
M.matText=function(x){return (x.standard&&x.grade)?[x.family,x.standard+' '+x.grade,x.productForm].filter(Boolean).join(' | '):x.title+' ('+x.standardGrade+')';};
/* Allowable stress for one material, design code, edition and temperature.
   Only Controlled rows with a value and the same code and edition count. Between two rows: linear interpolation. No extrapolation, no assumed values. */
M.allowableStress=function(matId,code,edition,tempC){
  var m=M.materials.find(matId);
  if(!m)return {ok:false,msg:'Material '+matId+' was not found in the Material Library.'};
  if(!code||!edition||tempC===null||tempC===undefined||isNaN(tempC))return {ok:false,msg:'Design code, edition and design temperature are required to read the allowable stress.'};
  var ci=function(x){return String(x||'').trim().toLowerCase();},all=m.stressTable||[],name=M.matText(m);
  var inCode=all.filter(function(r){return ci(r.designCode)===ci(code);}),inEd=inCode.filter(function(r){return ci(r.edition)===ci(edition);});
  var rows=inEd.filter(function(r){return r.status==='Controlled'&&r.stress!==null&&r.stress!==undefined&&r.temp!==null&&r.temp!==undefined;}).sort(function(a,b){return a.temp-b.temp;});
  var where=' Material Library > '+name+' > Allowable stress table.';
  if(!all.length)return {ok:false,msg:'The material '+name+' has no allowable stress rows.'+where};
  if(!inCode.length)return {ok:false,msg:'No allowable stress rows for design code '+code+'. Rows exist for: '+C.uniq(all.map(function(r){return r.designCode||'(no code)';})).join(', ')+'.'+where};
  if(!inEd.length)return {ok:false,msg:'No allowable stress rows for '+code+' edition '+edition+'. Editions entered: '+C.uniq(inCode.map(function(r){return r.edition||'(none)';})).join(', ')+'.'+where};
  if(!rows.length)return {ok:false,msg:'Rows for '+code+' '+edition+' exist but none is Controlled with a temperature and stress value. Verify them and set Status to Controlled.'+where};
  var hit=rows.filter(function(r){return r.temp===tempC;})[0];
  if(hit)return {ok:true,value:hit.stress,interpolated:false,source:hit.source};
  for(var i=0;i<rows.length-1;i++){
    if(tempC>rows[i].temp&&tempC<rows[i+1].temp){
      var a=rows[i],b=rows[i+1];
      return {ok:true,value:a.stress+(b.stress-a.stress)*(tempC-a.temp)/(b.temp-a.temp),interpolated:true,source:'Interpolated between '+a.temp+' and '+b.temp+' °C'};
    }
  }
  return {ok:false,msg:'The design temperature '+tempC+' °C is outside the Controlled range of '+rows[0].temp+' to '+rows[rows.length-1].temp+' °C ('+code+' '+edition+'). Add a Controlled row that covers it; values are never extrapolated.'+where};
};

/* ---------- damage mechanisms ---------- */
M.mechanisms=new C.Entity({key:'caya-mechanisms',prefix:'DMG',noun:'Damage Mechanism',nameKey:'name',unique:['name'],
  sections:[
    {title:'Identification',fields:[
      {key:'name',label:'Damage mechanism',type:'text',required:true,maxLength:100,wide:true,hint:'For example Pitting corrosion or 885 °F (475 °C) Embrittlement.'},
      {key:'description',label:'Description of damage',type:'textarea',wide:true,maxLength:1000,hint:'Write a short description in your own words. Do not paste text from the standard.'},
      {key:'reference',label:'Reference',type:'text',maxLength:160,wide:true,hint:'API 571 section number or your own knowledge record ID.'}
    ]},
    {title:'Applicability',fields:[
      {key:'affectedMaterials',label:'Affected materials',type:'textarea',maxLength:600},
      {key:'criticalFactors',label:'Critical factors',type:'textarea',maxLength:600},
      {key:'affectedUnits',label:'Affected units or asset',type:'textarea',maxLength:600},
      {key:'appearance',label:'Appearance / morphology',type:'textarea',maxLength:600}
    ]},
    {title:'Control and monitoring',fields:[
      {key:'prevention',label:'Prevention / mitigation',type:'textarea',maxLength:600},
      {key:'inspection',label:'Inspection and monitoring',type:'textarea',maxLength:600},
      {key:'related',label:'Related mechanisms',type:'text',maxLength:200,wide:true}
    ]}
  ],
  seed:function(){
    function g(id,name,extra){return Object.assign({id:id,name:name,status:'Active',revision:'01',updated:d},extra||{});}
    return [
      g('DMG-001','General corrosion',{criticalFactors:'Environment / water'}),
      g('DMG-002','Pitting corrosion',{criticalFactors:'Chloride / stagnant water'}),
      g('DMG-003','Erosion-corrosion',{criticalFactors:'Velocity / solids'}),
      g('DMG-004','Corrosion under insulation',{criticalFactors:'Insulated + wet environment'}),
      g('DMG-005','885 °F (475 °C) Embrittlement',{affectedMaterials:'Ferritic SS / duplex SS / susceptible weld metals',criticalFactors:'Material chemistry • ferrite • temperature • exposure time',prevention:'Material selection • temperature control • operating controls'})
    ];
  }
});

/* ---------- inspection methods and techniques ---------- */
M.methods=new C.Entity({key:'caya-methods',prefix:'MTH',noun:'Method',nameKey:'code',unique:['code'],
  sections:[
    {title:'Identification',fields:[
      {key:'code',label:'Method code',type:'text',required:true,maxLength:30,hint:'For example VT, UT or UTWT.'},
      {key:'name',label:'Method / technique name',type:'text',required:true,maxLength:100},
      {key:'kind',label:'Record type',type:'select',options:['Method','Technique'],required:true,hint:'A technique belongs to a parent method, for example thickness gauging under UT.'},
      {key:'parentId',label:'Parent method',type:'ref',hint:'Only for techniques.',
        refs:function(cur){return M.methods.items.filter(function(x){return x.kind==='Method'&&(x.status==='Active'||x.id===cur);}).map(function(x){return {v:x.id,t:x.code+' - '+(x.name||'')};});},
        refText:function(v){var x=M.methods.find(v);return x?x.code+' - '+(x.name||''):v+' (not found)';}}
    ]},
    {title:'Applicability',fields:[
      {key:'typicalDefects',label:'Typical defects / condition',type:'textarea',wide:true,maxLength:600},
      {key:'suitableMaterial',label:'Suitable material',type:'text',maxLength:120},
      {key:'preparation',label:'Preparation',type:'text',maxLength:160}
    ]},
    {title:'NDT variables',note:'Store the variables that define how the method or technique is applied.',fields:[
      {key:'equipment',label:'Asset',type:'text',maxLength:160},
      {key:'sensitivity',label:'Sensitivity / calibration',type:'text',maxLength:160},
      {key:'coverage',label:'Coverage',type:'text',maxLength:160},
      {key:'surfaceCondition',label:'Surface condition',type:'text',maxLength:160},
      {key:'temperature',label:'Temperature limits',type:'text',maxLength:160},
      {key:'geometry',label:'Geometry',type:'text',maxLength:160},
      {key:'access',label:'Access',type:'text',maxLength:160},
      {key:'personnel',label:'Personnel qualification',type:'text',maxLength:160},
      {key:'acceptance',label:'Acceptance criteria',type:'textarea',wide:true,maxLength:600},
      {key:'procedure',label:'Procedure / standard',type:'text',maxLength:160},
      {key:'evidenceFile',label:'Evidence file',type:'text',maxLength:160}
    ]}
  ],
  seed:function(){
    function m(id,code,name,defects,mat,prep){return {id:id,code:code,name:name,kind:'Method',typicalDefects:defects,suitableMaterial:mat,preparation:prep,status:'Active',revision:'01',updated:d};}
    return [
      m('MTH-001','VT','Visual Testing','Surface condition, deformation, leaks, visible cracks','Most materials','Clean / accessible surface'),
      m('MTH-002','UT','Ultrasonic Testing','Thickness loss, laminations, volumetric defects (technique-dependent)','Metals / suitable geometry','Couplant + suitable surface'),
      m('MTH-003','RT','Radiographic Testing','Volumetric internal discontinuities','Welds / suitable materials','Access + radiation controls'),
      m('MTH-004','MT','Magnetic Particle','Surface & near-surface cracks','Ferromagnetic materials','Clean surface + magnetization direction'),
      m('MTH-005','PT','Liquid Penetrant','Surface-breaking cracks / porosity','Non-porous materials','Clean, dry, suitable surface')
    ];
  }
});

/* ---------- asset ---------- */
var F_MATERIAL={key:'materialId',label:'Primary material',type:'ref',refs:refOptions(M.materials,M.matText),refText:refTextFn(M.materials,M.matText),hint:'Choose from the Materials database.'};
var F_SERVICE={key:'serviceId',label:'Service / Fluid',type:'ref',
  refs:function(cur){return M.serviceList().filter(function(s){return s.status!=='Inactive'||s.id===cur;}).map(function(s){return {v:s.id,t:s.name+' ('+s.id+')'};});},
  refText:function(v){var n=M.serviceName(v);return n?n+' ('+v+')':v+' (not found)';},hint:'Choose from Services & Fluids.'};

M.EQ_GENERAL=[
  {title:'General information',fields:[
    {key:'tag',label:'Tag',type:'text',required:true,maxLength:40,hint:'For example 42-V-30001.'},
    {key:'name',label:'Asset name',type:'text',required:true,maxLength:100},
    {key:'function',label:'Function',type:'text',maxLength:160,wide:true},
    {key:'unit',label:'Unit',type:'text',maxLength:60},
    {key:'area',label:'Area',type:'text',maxLength:60},
    {key:'assetClass',label:'Asset type',type:'select',options:M.lists.assetClasses,required:true,hint:'Fixed Static, Piping or Rotating Equipment. Piping assets are corrosion loops, for example PL-QW-001.'},
    {key:'equipmentType',label:'Asset sub-type',type:'select',options:M.lists.eqTypes},
    {key:'insulation',label:'Insulation',type:'select',options:M.lists.insulation},
    {key:'paintCoating',label:'Paint / coating',type:'text',maxLength:80},
    {key:'category',label:'Category',type:'text',maxLength:80},
    {key:'concernType',label:'Concern type',type:'text',maxLength:120,wide:true}
  ]},
  {title:'Design codes',note:'The primary code is the main design basis. Additional codes cover complementary requirements. Which code applies to which component is decided in the Component Library.',fields:[
    {key:'designCode',label:'Primary design code',type:'select',options:M.lists.designCodes},
    {key:'designCodeEdition',label:'Edition / year / revision',type:'text',maxLength:40},
    {key:'additionalCodes',label:'Additional design codes',type:'table',cols:[
      {key:'code',label:'Code',type:'select',options:M.lists.designCodes},
      {key:'edition',label:'Edition / year / revision',type:'text'},
      {key:'scope',label:'Applicable scope or purpose',type:'text'}]}
  ]},
  {title:'Lifecycle and status',fields:[
    {key:'condition',label:'Status',type:'select',options:M.lists.conditions},
    {key:'owner',label:'Owner',type:'text',maxLength:80},
    {key:'description',label:'Asset description / notes',type:'textarea',rows:4,wide:true,maxLength:1500,blank:'—',hint:'Free engineering notes, operating context, special inspection considerations.'}
  ]},
  {title:'Classification',fields:[
    /* material is defined on each component, not on the asset: kept hidden so existing values and references survive */
    Object.assign({},F_MATERIAL,{hidden:true}),
    {key:'materialText',label:'Materials (free text)',type:'text',maxLength:80,hidden:true},
    {key:'legacyData',label:'Archived values of removed fields',type:'text',maxLength:400,hidden:true},
    {key:'inspectionCategory',label:'Inspection category',type:'text',maxLength:80,hint:'For example External / Internal.'},
    {key:'rbiCriticality',label:'RBI criticality',type:'select',options:M.lists.rbi}
  ]}
];
M.EQ_PROCESS=[
  {title:'Process / design conditions',fields:[
    F_SERVICE,
    {key:'serviceText',label:'Service (free text)',type:'text',maxLength:80,hint:'Use when there is no service record yet.'},
    {key:'phase',label:'Phase',type:'select',options:M.lists.phases},
    {key:'opTemp',label:'Operating temperature',unit:'°C',type:'number',min:-273.15,max:2000},
    {key:'designTemp',label:'Design temperature',unit:'°C',type:'number',min:-273.15,max:2000},
    {key:'opPressure',label:'Operating pressure',unit:'barg',type:'number',min:-1.02,max:2000},
    {key:'designPressure',label:'Design pressure',unit:'barg',type:'number',min:-1.02,max:2000},
    {key:'h2s',label:'H₂S',type:'select',options:LEVELS},
    {key:'co2',label:'CO₂',type:'select',options:LEVELS}
  ]},
  {title:'Additional process inputs',note:'Process values are source data. Changes create a new revision and stay traceable to the source record.',fields:[
    {key:'flowVelocity',label:'Flow / velocity',type:'text',maxLength:120},
    {key:'waterChemistry',label:'Water chemistry',type:'text',maxLength:120},
    {key:'ph',label:'pH',type:'number',min:0,max:14},
    {key:'chloride',label:'Chloride',unit:'ppm',type:'number',min:0,max:1000000},
    {key:'pressureCycle',label:'Pressure cycle',type:'text',maxLength:120},
    {key:'startupShutdown',label:'Start-up / shutdown',type:'text',maxLength:120},
    {key:'iowLimits',label:'IOW limits',type:'text',maxLength:120},
    {key:'stressSources',label:'Stress',type:'text',maxLength:120,hint:'For example Pressure + thermal.'},
    {key:'processSource',label:'Source of process data',type:'text',maxLength:160,wide:true,hint:'Datasheet, PFD, lab report or other source record.'}
  ]}
];
var CLASS_OF={'Vessel':'Fixed Static','Tower / Column':'Fixed Static','Exchanger':'Fixed Static','Reactor':'Fixed Static','Tank':'Fixed Static','Furnace / Heater':'Fixed Static','Piping':'Piping','Pump':'Rotating Equipment','Compressor':'Rotating Equipment'};
M.equipment=new C.Entity({key:'caya-equipment',prefix:'EQ',noun:'Asset',nameKey:'tag',unique:['tag'],migrateVersion:'v3-asset',
  migrate:function(x){
    if('assetClass' in x&&'legacyData' in x)return x;
    var y=Object.assign({},x),old={};
    if(!('assetClass' in x))y.assetClass=CLASS_OF[x.equipmentType]||null;
    /* the two removed fields are no longer shown anywhere; their values are kept in a hidden archive field */
    [['corrosionLoop','Corrosion loop'],['normalNoFlow','Normal no flow']].forEach(function(f){if(!C.isBlank(x[f[0]]))old[f[1]]=String(x[f[0]]);delete y[f[0]];});
    y.history=(x.history||[]).map(function(h){
      var keep=(h.changes||[]).filter(function(c){if(/\(field removed\)$/.test(c.label)){old[c.label.replace(' (field removed)','')]=c.from;return false;}return true;});
      return keep.length===(h.changes||[]).length?h:Object.assign({},h,{changes:keep});
    });
    y.legacyData=Object.keys(old).length?JSON.stringify(old):'';
    if(!('assetClass' in x))y.history.unshift({revision:x.revision||'01',date:C.today(),note:'Structure update: Asset type added, Design codes section added'+(y.assetClass?'.':'. Asset type could not be derived from the sub-type: select it when editing.'),changes:[]});
    return y;
  },

  sections:M.EQ_GENERAL.concat(M.EQ_PROCESS),
  seed:function(){
    function e(id,tag,name,unit,area,type,ins,cat,rbi,cond,extra){return Object.assign({id:id,tag:tag,name:name,unit:unit,area:area,equipmentType:type,insulation:ins,inspectionCategory:cat,rbiCriticality:rbi,condition:cond,status:'Active',revision:'01',updated:d},extra||{});}
    return [
      e('EQ-001','42-V-30001','Quench Water Tower','LDPE','North','Vessel','Hot insulated','External / Internal','Medium','In Service',{
        function:'Cooling / separation of quench water',paintCoating:'Epoxy system',category:'Overhaul',concernType:'Inspection / Mechanical / Operation Concern',owner:'Mechanical / Inspection',
        materialId:'MAT-001',serviceId:'SVC-001',phase:'Liquid',opTemp:85,designTemp:120,opPressure:3.2,designPressure:6,h2s:'Not expected',co2:'Low',chloride:150,stressSources:'Pressure + thermal'}),
      e('EQ-002','30-E-201','Quench Water Exchanger','LDPE','North','Exchanger','Hot insulated','UTWT / Visual','High','In Service',{materialText:'CS + SS',serviceText:'Wash Oil / Water'}),
      e('EQ-003','41-R-1201','LDPE Reactor','LDPE','Reactor','Reactor','Hot insulated','Internal / NDT','High','Inspection Due',{materialId:'MAT-002',serviceText:'Ethylene / Catalyst'}),
      e('EQ-004','31-T-201','Storage Tank','Utility','Tank Farm','Tank','None','Visual / UT','Low','In Service',{materialId:'MAT-001',serviceText:'Process Water'})
    ];
  }
});
M.eqText=function(x){return x.tag+' - '+x.name;};
M.eqRef={key:'equipmentId',label:'Asset',type:'ref',required:true,refs:refOptions(M.equipment,M.eqText),refText:refTextFn(M.equipment,M.eqText)};

/* ---------- documents (register of controlled documents, metadata only) ---------- */
M.documents=new C.Entity({key:'caya-documents',prefix:'DOC',noun:'Document',nameKey:'title',
  sections:[
    {title:'Link',fields:[M.eqRef]},
    {title:'Document',fields:[
      {key:'docType',label:'Document type',type:'select',options:M.lists.docTypes,required:true},
      {key:'title',label:'Title / number',type:'text',maxLength:120,required:true},
      {key:'docRevision',label:'Document revision',type:'text',maxLength:30},
      {key:'issueDate',label:'Issue date',type:'date'},
      {key:'source',label:'Source',type:'text',maxLength:120},
      {key:'format',label:'File format',type:'select',options:M.lists.docFormats},
      {key:'location',label:'File location / link',type:'text',maxLength:300,wide:true,hint:'Caya stores the record only. Enter where the file is kept (document system, shared folder or web link).'},
      {key:'linkedRevision',label:'Linked asset revision',type:'text',maxLength:20},
      {key:'access',label:'Access control',type:'select',options:M.lists.access}
    ]}
  ],
  seed:function(){
    var fm={'Data Sheet':'PDF','P&ID':'PDF','PFD':'PDF','Design Document':'PDF','Thickness Map':'PDF / XLSX','Inspection Map':'JPG / PNG','Inspection Report':'PDF','Material Certificate':'PDF'};
    return M.coreDocTypes.map(function(t,i){return {id:'DOC-'+String(i+1).padStart(3,'0'),equipmentId:'EQ-001',docType:t,title:t,format:fm[t],status:'Active',revision:'01',updated:d};});
  }
});
M.docForm=[{title:'Document',fields:M.documents.cfg.sections[1].fields}];

/* ---------- inspection results ---------- */
M.inspections=new C.Entity({key:'caya-inspections',prefix:'INS',noun:'Inspection Report',nameKey:'title',
  sections:[
    {title:'Link',fields:[M.eqRef]},
    {title:'Inspection',fields:[
      {key:'date',label:'Inspection date',type:'date',required:true},
      {key:'inspector',label:'Inspector',type:'text',maxLength:80},
      {key:'title',label:'Inspection title',type:'text',required:true,maxLength:120,wide:true,hint:'For example External Visual or UT Thickness.'},
      {key:'methodId',label:'Method',type:'ref',refs:refOptions(M.methods,function(x){return x.code+' - '+(x.name||'');}),refText:refTextFn(M.methods,function(x){return x.code+' - '+(x.name||'');})},
      {key:'fileRef',label:'Report file / location',type:'text',maxLength:300,hint:'Where the report file is kept. A value here shows a check mark in the list.'},
      {key:'notes',label:'Description / inspection note',type:'textarea',wide:true,maxLength:1500}
    ]},
    {title:'Finding',note:'Set Finding to Yes to record a structured finding. Defect and disposition are then required.',fields:[
      {key:'finding',label:'Finding',type:'select',options:YESNO,required:true},
      {key:'defect',label:'Defect',type:'text',maxLength:160},
      {key:'mechanismId',label:'Damage mechanism',type:'ref',refs:refOptions(M.mechanisms,function(x){return x.name;}),refText:refTextFn(M.mechanisms,function(x){return x.name;})},
      {key:'location',label:'Location',type:'text',maxLength:160},
      {key:'evidence',label:'Evidence',type:'text',maxLength:200},
      {key:'severity',label:'Severity',type:'select',options:M.lists.severity},
      {key:'disposition',label:'Disposition',type:'select',options:M.lists.disposition},
      {key:'ffsRef',label:'FFS case reference',type:'text',maxLength:80,hint:'Enter the FFS case ID when one is created.'}
    ]}
  ],
  seed:function(){
    function i(id,date,who,title,mth,finding){return {id:id,equipmentId:'EQ-001',date:date,inspector:who,title:title,methodId:mth,fileRef:'Sample file reference',finding:finding,status:'Active',revision:'01',updated:d};}
    return [i('INS-001','2026-08-14','A. Rahimi','External Visual','MTH-001','No'),i('INS-002','2026-08-14','M. Karimi','UT Thickness','MTH-002','Yes'),i('INS-003','2025-06-22','S. Ahmadi','Internal Visual','MTH-001','No')];
  }
});
M.inspForm=[{title:'Inspection',fields:M.inspections.cfg.sections[1].fields},M.inspections.cfg.sections[2]];

/* ---------- screening: damage mechanisms assigned to asset by the engineer ---------- */
M.screening=new C.Entity({key:'caya-screening',prefix:'SCR',noun:'Screening Assignment',nameKey:'basis',
  sections:[
    {title:'Link',fields:[M.eqRef]},
    {title:'Assignment',fields:[
      {key:'mechanismId',label:'Damage mechanism',type:'ref',required:true,refs:refOptions(M.mechanisms,function(x){return x.name;}),refText:refTextFn(M.mechanisms,function(x){return x.name;})},
      {key:'basis',label:'Basis / screening trigger',type:'text',maxLength:200,wide:true,hint:'Why this mechanism applies, for example Chloride / stagnant water.'}
    ]}
  ],
  seed:function(){
    var b=['Environment / water','Chloride / stagnant water','Velocity / solids','Insulated + wet environment'];
    return b.map(function(t,i){return {id:'SCR-00'+(i+1),equipmentId:'EQ-001',mechanismId:'DMG-00'+(i+1),basis:t,status:'Active',revision:'01',updated:d};});
  }
});
M.scrForm=[{title:'Assignment',fields:M.screening.cfg.sections[1].fields}];

/* ---------- seed base data owned by services.html so references always resolve ---------- */
function seedBase(){
  var f=C.readRaw('caya-fluids');
  if(!f||!f.length){
    C.writeRaw('caya-fluids',[
      {id:'FLD-001',name:'Water',category:'Water / Aqueous',description:'Generic water fluid definition',status:'Active',revision:'01',updated:d},
      {id:'FLD-002',name:'Ethylene',category:'Hydrocarbon',description:'Generic ethylene fluid definition',status:'Active',revision:'01',updated:d},
      {id:'FLD-003',name:'Wash Oil',category:'Hydrocarbon',description:'Generic wash oil fluid definition',status:'Active',revision:'01',updated:d}]);
    f=C.readRaw('caya-fluids');
  }
  if(C.readRaw('caya-services')===null){
    var w=f.filter(function(x){return String(x.name).toLowerCase()==='water';})[0];
    C.writeRaw('caya-services',w?[{id:'SVC-001',name:'Quench Water',fluidId:w.id,unit:'LDPE',state:'Continuous',opTemp:85,opPressure:3.5,chloride:150,water:'Present',amine:'None',steam:'None',notes:'Sample record matching asset 42-V-30001. H₂S and CO₂ are not reported.',status:'Active',revision:'01',updated:d}]:[]);
  }
}
M.init=function(){
  seedBase();
  ['materials','mechanisms','methods','equipment','documents','inspections','screening'].forEach(function(k){M[k].load();});
};
M.reload=M.init;
})();
