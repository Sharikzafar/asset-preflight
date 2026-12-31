'use strict';
(() => {
  const A=window.AssetPreflight;
  const el=id=>document.getElementById(id);
  let policy=A.parsePolicy(), raw=[], evaluated=[], busy=false, token=0;
  const txt=(tag,content,cls)=>{const e=document.createElement(tag);e.textContent=content;if(cls)e.className=cls;return e;};
  const append=(e,...children)=>{e.append(...children);return e;};
  const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(2)+' MiB';
  function readPolicy(){
    const ratio=el('ratio').value==='custom'?el('custom-ratio').value.trim():el('ratio').value;
    return A.parsePolicy({minWidth:Number(el('minWidth').value),minHeight:Number(el('minHeight').value),maxMiB:Number(el('maxMiB').value),ratio,tolerance:Number(el('tolerance').value),formats:[...document.querySelectorAll('.checks input:checked')].map(x=>x.value)});
  }
  function setBusy(state){busy=state;for(const id of ['choose-files','choose-folder','demo'])el(id).disabled=state;}
  function render(){
    evaluated=A.markDuplicates(raw.map(x=>A.assess(x,policy)));
    el('metric-total').textContent=evaluated.length;
    el('metric-pass').textContent=evaluated.filter(x=>x.status==='PASS').length;
    el('metric-fail').textContent=evaluated.filter(x=>x.status==='FAIL').length;
    el('metric-dup').textContent=evaluated.filter(x=>x.duplicateCount>1).length;
    const f=el('filter').value;
    const visible=evaluated.filter(x=>f==='all'||f==='duplicate'&&x.duplicateCount>1||x.status===f);
    el('summary').textContent=visible.length+' of '+evaluated.length+' items';
    for(const id of ['export-json','export-csv','clear'])el(id).disabled=!evaluated.length;
    const rows=el('rows');rows.replaceChildren();
    if(!visible.length){const td=txt('td',evaluated.length?'No assets match this filter.':'No assets yet. Add files or try the synthetic demo.','empty');td.colSpan=5;rows.append(append(document.createElement('tr'),td));return;}
    for(const r of visible){
      const tr=document.createElement('tr');const file=append(document.createElement('td'),txt('strong',r.name),txt('span',r.format||'Unsupported / damaged','filemeta'));
      const dim=append(document.createElement('td'),txt('strong',r.width&&r.height?r.width+' × '+r.height:'—'),txt('span',r.ratio||'—','filemeta'));
      const status=append(document.createElement('td'),txt('span',r.status,'status '+r.status));
      if(r.duplicateCount>1)status.append(txt('span',r.duplicateCount+' identical files','dup'));
      const details=document.createElement('details');details.append(txt('summary','Inspect'));
      const list=document.createElement('ul');
      for(const issue of r.issues)list.append(txt('li','Rule: '+issue));
      for(const warning of r.warnings)list.append(txt('li','Review: '+warning));
      for(const s of r.signals)list.append(txt('li',s));
      if(!r.signals.length)list.append(txt('li','No supported explicit metadata markers observed.'));
      if(r.sha256)list.append(txt('li','SHA-256: '+r.sha256));
      details.append(list);
      tr.append(file,dim,txt('td',size(r.bytes)),status,append(document.createElement('td'),details));rows.append(tr);
    }
  }
  el('rules-form').addEventListener('submit',ev=>{ev.preventDefault();try{policy=readPolicy();el('policy-error').textContent='';render();}catch(e){el('policy-error').textContent=e.message;}});
  el('ratio').addEventListener('change',()=>{el('custom-wrap').hidden=el('ratio').value!=='custom';});
  el('reset-rules').addEventListener('click',()=>{el('rules-form').reset();el('custom-wrap').hidden=true;policy=A.parsePolicy();el('policy-error').textContent='';render();});
  el('filter').addEventListener('change',render);
  el('choose-files').addEventListener('click',()=>el('files').click());
  el('choose-folder').addEventListener('click',()=>el('folder').click());
  for(const id of ['files','folder'])el(id).addEventListener('change',ev=>{const files=[...ev.target.files];ev.target.value='';scan(files,id==='folder');});
  const drop=el('drop');drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('drag');});drop.addEventListener('dragleave',()=>drop.classList.remove('drag'));drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('drag');scan([...e.dataTransfer.files],false);});
  async function scan(files,folder=false){
    if(busy)return;
    if(folder)files=files.filter(f=>/\.(png|jpe?g|webp)$/i.test(f.name));
    if(files.length===0){el('scan-status').textContent='No regular image files found. Try Choose folder or Choose files.';return;}
    if(raw.length+files.length>500){el('scan-status').textContent='Maximum 500 files per batch. Clear the batch or select fewer files.';return;}
    const current=++token;setBusy(true);
    for(let i=0;i<files.length;i++){
      if(current!==token)return;
      const f=files[i],name=f.webkitRelativePath||f.name;
      el('scan-status').textContent='Inspecting '+(i+1)+' of '+files.length+' — '+name;
      try{
        if(f.size>A.MAX_BYTES)throw Error('File exceeds 100 MiB safety limit');
        const buffer=await f.arrayBuffer(),r=A.inspect(buffer,name);
        let hash=null;
        if(window.crypto?.subtle){try{hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(x=>x.toString(16).padStart(2,'0')).join('');}catch{}}
        if(!hash)r.warnings.push('SHA-256 unavailable; duplicate check skipped');
        if(current!==token)return;
        raw.push({...r,sha256:hash});
      }catch(e){if(current!==token)return;raw.push({...A.inspect(new Uint8Array(),name),bytes:f.size,error:e.message,sha256:null});}
      if(i%10===0)render();
    }
    if(current!==token)return;
    setBusy(false);render();el('scan-status').textContent='Inspected '+files.length+' new file'+(files.length===1?'':'s')+' locally. '+raw.length+' total.';
  }
  el('clear').addEventListener('click',()=>{token++;setBusy(false);raw=[];render();el('scan-status').textContent='Batch cleared. Original files unchanged.';});
  function download(name,content,mime){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  el('export-json').addEventListener('click',()=>download('asset-preflight.json',JSON.stringify(A.report(evaluated,policy),null,2),'application/json'));
  el('export-csv').addEventListener('click',()=>download('asset-preflight.csv',A.csv(evaluated),'text/csv;charset=utf-8'));
  el('demo').addEventListener('click',async()=>{
    if(busy)return;
    // Synthetic shapes, created entirely in the browser, no external media.
    async function sample(w,h,colour){
      const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
      x.fillStyle=colour;x.fillRect(0,0,w,h);x.fillStyle='#263927';x.fillRect(w*.15,h*.15,w*.7,h*.7);return new Promise(res=>c.toBlob(res,'image/png'));
    }
    const [large,small]=await Promise.all([sample(1080,1350,'#d6f667'),sample(680,680,'#edebe4')]);
    await scan([new File([large],'synthetic-portrait.png',{type:'image/png'}),new File([large],'synthetic-portrait-copy.png',{type:'image/png'}),new File([small],'synthetic-square.png',{type:'image/png'}),new File(['not an image'],'synthetic-invalid.png',{type:'image/png'})]);
  });
  render();
})();
