'use strict';
const fs=require('node:fs'),path=require('node:path');
const here=__dirname;
const read=f=>fs.readFileSync(path.join(here,f),'utf8');
const output=read('index.html').replace('<link rel="stylesheet" href="styles.css">','<style>'+read('styles.css')+'</style>')
  .replace('<script src="core.js"></script>','<script>'+read('core.js').replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace('<script src="ui.js"></script>','<script>'+read('ui.js').replace(/<\/script/gi,'<\\/script')+'</script>');
fs.mkdirSync(path.join(here,'dist'),{recursive:true});
fs.writeFileSync(path.join(here,'dist','Asset-Preflight.html'),output);
console.log('Built dist/Asset-Preflight.html');
