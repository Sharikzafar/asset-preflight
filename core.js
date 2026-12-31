/* Asset Preflight v0.1 — original, local-only image inspection. */
((root, factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AssetPreflight = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';
  const VERSION = '0.1.0';
  const MAX_BYTES = 100 * 1024 * 1024;
  const FORMATS = ['PNG', 'JPEG', 'WEBP'];
  const DEFAULTS = Object.freeze({minWidth:0,minHeight:0,maxMiB:0,ratio:'any',tolerance:1,formats:FORMATS});
  const u16 = (v,o,l=false) => v.getUint16(o,l);
  const u32 = (v,o,l=false) => v.getUint32(o,l);
  const ascii = (b,o,n) => String.fromCharCode(...b.subarray(o,o+n));
  const eq = (b,o,s) => o+s.length <= b.length && [...s].every((c,i) => b[o+i]===c.charCodeAt(0));
  const contains = (b,o,n,s) => {
    // Only scan explicit metadata blocks; no arbitrary pixel or file-wide heuristics.
    const end = Math.min(o+n, b.length);
    outer: for(let i=o;i+s.length<=end;i++) {
      for(let j=0;j<s.length;j++) if(b[i+j]!==s.charCodeAt(j)) continue outer;
      return true;
    }
    return false;
  };
  function parsePolicy(raw={}) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Policy must be an object');
    for(const k of Object.keys(raw)) if(!Object.prototype.hasOwnProperty.call(DEFAULTS,k)) throw Error('Unknown policy key: '+k);
    const p={...DEFAULTS,...raw};
    for (const k of ['minWidth','minHeight','maxMiB','tolerance']) {
      if (typeof p[k] !== 'number' || !Number.isFinite(p[k]) || p[k] < 0) throw Error(k+' must be a non-negative number');
    }
    if (!Number.isInteger(p.minWidth)||!Number.isInteger(p.minHeight)) throw Error('Dimension minimums must be integers');
    if (p.tolerance>100) throw Error('Tolerance must be at most 100%');
    if (typeof p.ratio !== 'string' || (p.ratio!=='any' && !/^\d+(?:\.\d+)?:\d+(?:\.\d+)?$/.test(p.ratio))) throw Error('Ratio must be any or W:H (e.g. 4:5)');
    if(p.ratio!=='any' && !p.ratio.split(':').every(x=>Number(x)>0&&Number.isFinite(Number(x)))) throw Error('Ratio components must be positive');
    if (!Array.isArray(p.formats)||p.formats.length===0||!p.formats.every(x=>FORMATS.includes(x))) throw Error('Select valid formats: PNG, JPEG, WEBP');
    return {minWidth:p.minWidth,minHeight:p.minHeight,maxMiB:p.maxMiB,ratio:p.ratio,tolerance:p.tolerance,formats:[...new Set(p.formats)]};
  }
  function inspect(input,name='asset') {
    const b = input instanceof Uint8Array ? input : new Uint8Array(input);
    const v = new DataView(b.buffer,b.byteOffset,b.byteLength);
    const r = {name:String(name),bytes:b.length,format:null,width:null,height:null,metadata:{exif:false,xmp:false,iptc:false,c2paContainer:false},signals:[],warnings:[],error:null};
    const warn = s => { if(!r.warnings.includes(s)) r.warnings.push(s); };
    const signal = (key,description) => {r.metadata[key]=true;if(!r.signals.includes(description)) r.signals.push(description);};
    const dimensions = (w,h) => {if(!w||!h) throw Error('Zero or invalid encoded dimensions');r.width=w;r.height=h;};
    if(b.length>MAX_BYTES) {r.error='File exceeds 100 MiB safety limit';return r;}
    try {
      if(b.length>=8 && [137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x)) {
        r.format='PNG'; let off=8, count=0,iend=false,idat=false;
        while(off<b.length) {
          if (off+12>b.length) throw Error('Truncated PNG chunk');
          const n=u32(v,off);const kind=ascii(b,off+4,4);const d=off+8;
          if(n>b.length-d-4) throw Error('PNG chunk exceeds file bounds');
          if(count===0 && kind!=='IHDR') throw Error('PNG IHDR must be first');
          if(kind==='IHDR'){if(count!==0||n!==13) throw Error('Invalid PNG IHDR');dimensions(u32(v,d),u32(v,d+4));}
          if(kind==='IDAT') idat=true;
          if(kind==='eXIf') signal('exif','PNG eXIf chunk present');
          if(kind==='iTXt'||kind==='tEXt'||kind==='zTXt'){
            if(eq(b,d,'XML:com.adobe.xmp\0')&&n>='XML:com.adobe.xmp\0'.length) signal('xmp','PNG XMP text keyword present');
            if(contains(b,d,Math.min(n,80),'Raw profile type iptc')) signal('iptc','PNG IPTC raw-profile keyword present');
          }
          if(kind==='caBX') signal('c2paContainer','PNG caBX chunk present (not verified)');
          off=d+n+4;count++;
          if(kind==='IEND'){if(n!==0) throw Error('Invalid PNG IEND');iend=true;break;}
        }
        if(!idat||!iend) throw Error('PNG missing IDAT or IEND');
        if(off!==b.length) warn('Bytes remain after PNG IEND');
      } else if (b.length>=2 && b[0]===255 && b[1]===216) {
        r.format='JPEG'; let off=2,sos=false,eoi=false,jumbf=false;
        const SOF=new Set([0xC0,0xC1,0xC2,0xC3,0xC5,0xC6,0xC7,0xC9,0xCA,0xCB,0xCD,0xCE,0xCF]);
        while(off<b.length){
          if(b[off++]!==255) throw Error('Invalid JPEG marker');
          while(off<b.length&&b[off]===255) off++;
          if(off>=b.length) throw Error('Truncated JPEG marker');
          const marker=b[off++];
          if(marker===0xD9){eoi=true;break;}
          if(marker===0x00||marker===0xD8) throw Error('Unexpected JPEG marker');
          if(marker===0x01||(marker>=0xD0&&marker<=0xD7)) continue;
          if(off+2>b.length) throw Error('Truncated JPEG segment');
          const len=u16(v,off),d=off+2,n=len-2;
          if(len<2||off+len>b.length) throw Error('JPEG segment exceeds file bounds');
          if(SOF.has(marker)) {
            if(n<6) throw Error('Invalid JPEG SOF');
            dimensions(u16(v,d+3),u16(v,d+1));
          }
          if(marker===0xE1 && n>=6 && eq(b,d,'Exif\0\0')) signal('exif','JPEG APP1 Exif header present');
          if(marker===0xE1 && ['http://ns.adobe.com/xap/1.0/\0','http://ns.adobe.com/xmp/extension/\0'].some(s=>n>=s.length&&eq(b,d,s))) signal('xmp','JPEG APP1 XMP header present');
          if(marker===0xED && n>=14 && eq(b,d,'Photoshop 3.0\0')){
            // Adobe Photoshop resource blocks: 8BIM + ID 0x0404 denotes IPTC-NAA.
            let a=d+14,end=d+n;
            while(a+12<=end && eq(b,a,'8BIM')){
              const id=u16(v,a+4),nameLen=b[a+6];const nameTotal=1+nameLen; const sizeAt=a+6+nameTotal+(nameTotal%2);
              if(sizeAt+4>end) break;
              const size=u32(v,sizeAt),next=sizeAt+4+size+(size%2);
              if(next>end) break;
              if(id===0x0404) signal('iptc','JPEG APP13 IPTC-NAA resource present');
              a=next;
            }
          }
          if(marker===0xEB&&n>=8&&eq(b,d,'JP')) {
            jumbf=true;
            if(contains(b,d,n,'c2pa')) signal('c2paContainer','JPEG APP11 JUMBF c2pa label candidate (not verified)');
          }
          off+=len;
          if(marker===0xDA){sos=true;break;}
        }
        if(!sos) throw Error('JPEG missing Start of Scan');
        // v0.1 does not parse entropy-coded data or later progressive scans.
        // Ensure an EOI marker is at least present; this is not integrity validation.
        for(let i=b.length-2;i>=off;i--) if(b[i]===255&&b[i+1]===217){eoi=true;if(i+2!==b.length) warn('Bytes remain after a JPEG EOI marker');break;}
        if(!eoi) throw Error('JPEG missing End of Image');
        if(jumbf&&!r.metadata.c2paContainer) warn('JPEG APP11 JUMBF present; not enough evidence to identify C2PA');
      } else if(b.length>=12&&eq(b,0,'RIFF')&&eq(b,8,'WEBP')){
        r.format='WEBP'; const end=u32(v,4,true)+8;
        if(end<12||end>b.length) throw Error('Truncated or invalid WebP RIFF length');
        if(end!==b.length) warn('Bytes remain after WebP RIFF container');
        let off=12,canvas=false,imageData=false,animation=false;
        while(off<end){
          if(off+8>end) throw Error('Truncated WebP chunk header');
          const kind=ascii(b,off,4),n=u32(v,off+4,true),d=off+8,next=d+n+(n%2);
          if(next>end) throw Error('WebP chunk exceeds RIFF bounds');
          if(kind==='VP8X') {
            if(n!==10) throw Error('Invalid WebP VP8X');
            dimensions(1+b[d+4]+(b[d+5]<<8)+(b[d+6]<<16),1+b[d+7]+(b[d+8]<<8)+(b[d+9]<<16));
            canvas=true;
            if(b[d]&2) animation=true;
          }
          if(kind==='VP8 '){
            if(n<10||b[d]&1||b[d+3]!==0x9d||b[d+4]!==1||b[d+5]!==0x2a) throw Error('Invalid WebP VP8 frame header');
            const w=u16(v,d+6,true)&0x3fff,h=u16(v,d+8,true)&0x3fff;
            if(!canvas) dimensions(w,h);imageData=true;
          }
          if(kind==='VP8L'){
            if(n<5||b[d]!==0x2f) throw Error('Invalid WebP VP8L frame header');
            const bits=u32(v,d+1,true);if(!canvas) dimensions((bits&0x3fff)+1,((bits>>>14)&0x3fff)+1);
            imageData=true;
          }
          if(kind==='ANMF'){if(n<16) throw Error('Invalid WebP ANMF header');imageData=true;}
          if(kind==='EXIF') signal('exif','WebP EXIF chunk present');
          if(kind==='XMP ') signal('xmp','WebP XMP chunk present');
          if(kind==='C2PA') signal('c2paContainer','WebP C2PA chunk present (not verified)');
          off=next;
        }
        if(!imageData) throw Error('WebP missing image/frame chunk');
        if(animation) warn('Animated WebP: encoded canvas dimensions reported, not frame details');
      } else throw Error('Unsupported image signature (supported: PNG, JPEG, WebP)');
      if(r.width===null||r.height===null) throw Error('Missing encoded dimensions');
    } catch(e){r.error=e.message;}
    return r;
  }
  function gcd(a,b){while(b){[a,b]=[b,a%b];}return a;}
  function assess(result, rawPolicy={}){
    const p=parsePolicy(rawPolicy), issues=[];
    if(result.error) issues.push(result.error);
    else {
      const ext=/\.([^.]+)$/.exec(result.name)?.[1].toLowerCase();
      const extFmt={png:'PNG',jpg:'JPEG',jpeg:'JPEG',webp:'WEBP'}[ext];
      if(extFmt!==result.format) issues.push('Filename extension does not match '+result.format+' signature');
      if(!p.formats.includes(result.format)) issues.push('Format '+result.format+' is not allowed');
      if(result.width<p.minWidth) issues.push('Width below '+p.minWidth+' px');
      if(result.height<p.minHeight) issues.push('Height below '+p.minHeight+' px');
      if(p.maxMiB>0&&result.bytes>p.maxMiB*1024*1024) issues.push('File exceeds '+p.maxMiB+' MiB');
      if(p.ratio!=='any'){
        const [w,h]=p.ratio.split(':').map(Number),expected=w/h,actual=result.width/result.height;
        if(Math.abs(actual-expected)/expected*100>p.tolerance+1e-9) issues.push('Aspect ratio outside '+p.ratio+' ± '+p.tolerance+'%');
      }
    }
    const g=result.width&&result.height?gcd(result.width,result.height):0;
    return {...result,ratio:g?result.width/g+':'+result.height/g:null,issues,status:issues.length?'FAIL':result.warnings.length?'REVIEW':'PASS'};
  }
  function markDuplicates(results){
    const groups=new Map();
    for(const r of results) if(r.sha256){if(!groups.has(r.sha256))groups.set(r.sha256,[]);groups.get(r.sha256).push(r.name);}
    return results.map(r=>({...r,duplicateCount:r.sha256?(groups.get(r.sha256)?.length||1):0}));
  }
  const COLUMNS=['name','format','width','height','ratio','bytes','status','sha256','duplicateCount','exif','xmp','iptc','c2paContainer','issues','warnings','signals'];
  function csv(results){
    const cell=x=>{
      let s=x==null?'':Array.isArray(x)?x.join('; '):String(x);
      if(/^[\x00-\x20]*[=+\-@]/.test(s)) s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
    };
    return [COLUMNS.join(','),...results.map(r=>COLUMNS.map(k=>cell(k in r.metadata?r.metadata[k]:r[k])).join(','))].join('\r\n')+'\r\n';
  }
  function report(results,policy){return {schemaVersion:1,toolVersion:VERSION,policy:parsePolicy(policy),results};}
  return {VERSION,MAX_BYTES,FORMATS,DEFAULTS,parsePolicy,inspect,assess,markDuplicates,csv,report};
});
