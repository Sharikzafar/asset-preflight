'use strict';
// A deterministic DOM harness tests wiring, file reading, hashing and report
// exports without installing a browser. It is not a visual/browser layout test.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{webcrypto}=require('node:crypto'),{File,Blob}=require('node:buffer');
const root=path.join(__dirname,'..'), A=require('../core.js');
const fixture=n=>fs.readFileSync(path.join(__dirname,'fixtures',n));
class E {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.events={};this.textContent='';this.value='';this.disabled=false;this.hidden=false;this.classList={add(){},remove(){}};}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  addEventListener(n,fn){this.events[n]=fn;}
  click(){if(!this.disabled)return this.events.click?.({target:this,preventDefault(){}});}
  fire(n,props={}){return this.events[n]?.({target:this,preventDefault(){},...props});}
}
function harness(){
  const ids=['files','folder','drop','ratio','custom-wrap','custom-ratio','minWidth','minHeight','maxMiB','tolerance','rules-form','policy-error','reset-rules','filter','metric-total','metric-pass','metric-fail','metric-dup','summary','rows','choose-files','choose-folder','demo','clear','export-json','export-csv','scan-status'];
  const all=Object.fromEntries(ids.map(id=>[id,new E()]));
  const reset=()=>{for(const [k,v] of Object.entries({ratio:'any',minWidth:'0',minHeight:'0',maxMiB:'0',tolerance:'1','custom-ratio':''}))all[k].value=v;};
  all['rules-form'].reset=reset;reset();all.filter.value='all';
  let blobs=[];
  const document={getElementById:id=>all[id],createElement:tag=>new E(tag),querySelectorAll:()=>A.FORMATS.map(value=>({value}))};
  const sandbox={window:{AssetPreflight:A,crypto:webcrypto},document,crypto:webcrypto,File,Blob,URL:{createObjectURL(b){blobs.push(b);return 'blob:test';},revokeObjectURL(){}},Uint8Array,setTimeout:(fn)=>fn()};
  vm.runInNewContext(fs.readFileSync(path.join(root,'ui.js'),'utf8'),sandbox,{filename:'ui.js'});
  return {all,blobs};
}
async function done(all,expected){for(let i=0;i<60;i++){if(all['scan-status'].textContent.includes(expected))return;await new Promise(r=>setTimeout(r,10));}throw Error('Scan did not complete');}
test('UI wiring uses actual files/hashes, filters, rules, exports and clear in simulated DOM',async()=>{
  const {all,blobs}=harness();
  assert.equal(all['metric-total'].textContent,0);
  assert.equal(all['export-json'].disabled,true);
  all.files.files=[new File([fixture('seed.png')],'a.png'),new File([fixture('seed.png')],'b.png'),new File([fixture('seed.jpg')],'c.jpg'),new File(['bad'],'d.png')];
  all.files.fire('change');await done(all,'Inspected 4');
  assert.equal(all['metric-total'].textContent,4);
  assert.equal(all['metric-pass'].textContent,3);
  assert.equal(all['metric-fail'].textContent,1);
  assert.equal(all['metric-dup'].textContent,2);
  all.ratio.value='4:5';all['rules-form'].fire('submit');
  assert.equal(all['metric-fail'].textContent,4);
  all['reset-rules'].click();assert.equal(all['metric-pass'].textContent,3);
  all.filter.value='FAIL';all.filter.fire('change');assert.equal(all.rows.children.length,1);
  all.filter.value='duplicate';all.filter.fire('change');assert.equal(all.rows.children.length,2);
  all['export-json'].click();let j=JSON.parse(await blobs[0].text());assert.equal(j.results.length,4);assert.equal(j.schemaVersion,1);assert.equal(j.results[0].sha256.length,64);
  all['export-csv'].click();assert.match(await blobs[1].text(),/^name,format,width,height/);
  all.clear.click();assert.equal(all['metric-total'].textContent,0);assert.equal(all['export-json'].disabled,true);
});
test('Unknown rule key rejected rather than silently ignored',()=>assert.throws(()=>A.parsePolicy({maxMiBs:3}),/Unknown policy key/));
test('Standalone build is self-contained and all scripts parse',()=>{
  const html=fs.readFileSync(path.join(root,'dist/Asset-Preflight.html'),'utf8');
  assert.ok(!html.includes('src="core.js"')&&!html.includes('src="ui.js"')&&!html.includes('href="styles.css"'));
  assert.match(html,/connect-src 'none'/);
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);assert.equal(scripts.length,2);
  scripts.forEach(s=>new vm.Script(s));
});
