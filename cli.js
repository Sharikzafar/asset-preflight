#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash}=require('node:crypto');
const core=require('./core.js');
const help=`Asset Preflight v${core.VERSION}
Usage: node cli.js [--policy policy.json] [--json|--csv] [--fail-review] FILE|DIRECTORY ...
       node cli.js --help
Scans individual files or PNG/JPEG/WebP assets recursively inside directories.
Symlinks are not followed. Results use relative/display names, never absolute paths.
Exit 0: passed; 1: one or more failures (or reviews with --fail-review); 2: invalid input.
JSON/CSV print to stdout; redirect explicitly to save. Original assets are read-only.`;
function args(argv){
  const opts={policy:{},output:'table',failReview:false,files:[]};
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    if(a==='--help'||a==='-h') return {help:true};
    if(a==='--policy'){
      if(!argv[i+1]) throw Error('--policy requires a path');
      opts.policy=JSON.parse(fs.readFileSync(argv[++i],'utf8'));
    } else if(a==='--json'||a==='--csv'){if(opts.output!=='table')throw Error('Choose one output option');opts.output=a.slice(2);}
    else if(a==='--fail-review') opts.failReview=true;
    else if(a==='--'){opts.files.push(...argv.slice(i+1));break;}
    else if(a.startsWith('-'))throw Error('Unknown option '+a);
    else opts.files.push(a);
  }
  if(!opts.files.length) throw Error('Supply at least one file or directory');
  opts.policy=core.parsePolicy(opts.policy);
  return opts;
}
const imageName = /\.(png|jpg|jpeg|webp)$/i;
function list(root){
  const absolute=path.resolve(root), name=path.basename(absolute)||'assets', top=fs.lstatSync(absolute);
  if(top.isSymbolicLink()) throw Error('Symlink inputs are not supported: '+name);
  if(!top.isDirectory()) {if(!top.isFile())throw Error('Not a regular file: '+name);return [{p:absolute,name}];}
  const found=[];
  function walk(dir,prefix){
    for(const ent of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
      if(ent.name.startsWith('.'))continue;
      const full=path.join(dir,ent.name),n=prefix+'/'+ent.name;
      if(ent.isSymbolicLink())continue;
      if(ent.isDirectory())walk(full,n);
      else if(ent.isFile()&&imageName.test(ent.name))found.push({p:full,name:n});
    }
  }
  walk(absolute,name);
  return found;
}
function scan(f,p){
  try{
    const stat=fs.lstatSync(f.p);
    if(!stat.isFile()||stat.isSymbolicLink())throw Error('Not a regular file');
    if(stat.size>core.MAX_BYTES)throw Error('File exceeds 100 MiB safety limit');
    const b=fs.readFileSync(f.p); // Read only. Paths/contents are never sent anywhere.
    return core.assess({...core.inspect(b,f.name),sha256:createHash('sha256').update(b).digest('hex')},p);
  }catch(e){return core.assess({...core.inspect(new Uint8Array(),f.name),error:e.code?'Could not read asset ('+e.code+')':e.message,sha256:null},p);}
}
function main(argv){
  try{
    const opts=args(argv);
    if(opts.help){console.log(help);return 0;}
    const files=opts.files.flatMap(list);
    if(!files.length)throw Error('No supported image filenames found');
    const results=core.markDuplicates(files.map(f=>scan(f,opts.policy)));
    if(opts.output==='json') console.log(JSON.stringify(core.report(results,opts.policy),null,2));
    else if(opts.output==='csv') process.stdout.write(core.csv(results));
    else {
      console.log('STATUS | FILE | DIMENSIONS | FORMAT | DUPLICATE GROUP');
      for(const r of results){
        console.log([r.status,JSON.stringify(r.name),r.width&&r.height?r.width+'×'+r.height:'—',r.format||'—',r.duplicateCount>1?r.duplicateCount:'—'].join(' | '));
        for(const issue of [...r.issues,...r.warnings,...r.signals]) console.log('  • '+issue);
      }
      console.log('\n'+results.length+' assets · '+results.filter(r=>r.status==='PASS').length+' passed · '+results.filter(r=>r.status==='FAIL').length+' failed · '+results.filter(r=>r.status==='REVIEW').length+' review');
    }
    return results.some(r=>r.status==='FAIL'||opts.failReview&&r.status==='REVIEW')?1:0;
  }catch(e){console.error('Asset Preflight: '+e.message);return 2;}
}
if(require.main===module) process.exitCode=main(process.argv.slice(2));
module.exports={main};
