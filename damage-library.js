/* Caya Damage Mechanism Library: reviewed records shipped with the site.
   Engineering summaries in Caya's own words; API 571 is cited, not copied.
   A record is added only if no mechanism with the same name exists, so user edits are never overwritten. */
(function(){
'use strict';
var M=CayaModels;
M.mechanisms.load();
var records=[
 {
  name:'Amine Corrosion',
  reference:'API RP 571, 3rd Ed. (2020), Para. 3.2',
  description:'Mostly localized metal loss in amine gas and liquid treating systems. The amine itself is not the main cause; attack comes from dissolved acid gases (H2S, CO2), heat stable amine salts, amine degradation products and other contaminants. Amine stress corrosion cracking is a separate mechanism (3.3).',
  affectedMaterials:'Mainly carbon steel (low-alloy steels can also thin). 300 series stainless steels and other stainless grades are considerably more resistant.',
  criticalFactors:'Amine type (aggressiveness generally MEA > DGA > DIPA > DEA > MDEA); acid gas loading; heat stable salts; oxygen ingress; temperature, especially in rich amine; acid gas flashing at pressure drops; velocity and turbulence; over-stripped lean amine; design and operating practice.',
  affectedUnits:'Amine treating units (e.g. crude, coker, FCC, reforming, hydroprocessing, tail gas). Regenerator and reboiler with feed/return lines, rich side of lean/rich exchangers, hot lean and hot rich amine piping, overhead condenser, pumps, reclaimer, absorber impingement areas and downstream of let-down valves.',
  appearance:'Uniform thinning at low velocity; localized, deeper metal loss at high velocity or turbulence; under-deposit attack; preferential attack at welds.',
  prevention:'Control acid gas loading, reboiler rate and temperature; limit heat stable salts; exclude oxygen and inert-blanket tanks; filter solids and remove hydrocarbons; minimize flashing; upgrade to stainless steel where needed; use inhibitors if required.',
  inspection:'Internal VT (turbulent areas, liquid/vapor interfaces, welds/HAZ) with pit gauge; UT thickness mapping; profile RT; permanent UT sensors; corrosion coupons/probes; monitor heat stable salts, degradation products and iron; watch exchanger and filter fouling.',
  related:'Amine Stress Corrosion Cracking (3.3)'
 }
];
records.forEach(function(r){
  var name=r.name.toLowerCase();
  var exists=M.mechanisms.items.some(function(x){return String(x.name||'').toLowerCase()===name;});
  if(!exists)M.mechanisms.create(r);
});
})();
