const fs=require('node:fs');const path=require('node:path');const at=__dirname;
let doc=fs.readFileSync(path.join(at,'page.html'),'utf8');
for(const [key,name] of Object.entries({ENGINE:'engine.js',DATA:'data.js',STATS:'stats.js',MNEMONICS:'mnemonics.js',UI:'ui.js',LEARN:'learn.js'})){
 const marker='/*APP_'+key+'*/';
 if(key==='LEARN'&&!doc.includes(marker))doc=doc.replace('</script>',marker+'\n</script>');
 if(!doc.includes(marker))throw Error('Missing '+marker);
 const body=fs.readFileSync(path.join(at,name),'utf8').replaceAll('</script','<\\/script');
 doc=doc.replace(marker,()=>body);
}
const output=process.argv.includes('--pages')?'index.html':'dist/index.html';
fs.mkdirSync(path.dirname(path.join(at,output)),{recursive:true});
fs.writeFileSync(path.join(at,output),doc);
