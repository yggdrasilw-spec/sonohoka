const fs=require('node:fs');const path=require('node:path');const at=__dirname;
let doc=fs.readFileSync(path.join(at,'page.html'),'utf8');
for(const [key,name] of Object.entries({ENGINE:'engine.js',DATA:'data.js',PRONUNCIATION:'../js/hyakunin-pronunciation.js',STATS:'stats.js',MNEMONICS:'mnemonics.js',UI:'ui.js',LEARN:'learn.js'})){
 const marker='/*APP_'+key+'*/';
 if(key==='LEARN'&&!doc.includes(marker))doc=doc.replace('</script>',marker+'\n</script>');
 if(!doc.includes(marker))throw Error('Missing '+marker);
 const body=fs.readFileSync(path.join(at,name),'utf8').replaceAll('</script','<\\/script');
 doc=doc.replace(marker,()=>body);
}
const crypto=require('node:crypto');
const assetDir=path.join(at,'assets');
const voiceManifest=JSON.parse(fs.readFileSync(path.join(assetDir,'cpu-take-voices.json'),'utf8'));
const clips=Object.fromEntries(Object.entries(voiceManifest.variants).map(([id,variant])=>{
 if(!/^cpu-take-[a-z0-9-]+\.mp3$/.test(variant.file))throw Error('Invalid CPU take audio file: '+id);
 const audio=fs.readFileSync(path.join(assetDir,variant.file));
 if(crypto.createHash('sha256').update(audio).digest('hex')!==variant.sha256)throw Error('CPU take audio hash differs: '+id);
 return [id,audio.toString('base64')];
}));
clips.swipe=fs.readFileSync(path.join(assetDir,'take-swipe.wav')).toString('base64');
for(const id of Object.values(voiceManifest.assignments)){
 if(!Object.hasOwn(clips,id))throw Error('Unknown CPU voice assignment: '+id);
}
const takeMarker='/*APP_TAKE_AUDIO*/ {assignments:{},clips:{}}';
if(!doc.includes(takeMarker))throw Error('Missing CPU take audio marker');
doc=doc.replace(takeMarker,()=>JSON.stringify({assignments:voiceManifest.assignments,clips}));
const output=process.argv.includes('--pages')?'index.html':'dist/index.html';
fs.mkdirSync(path.dirname(path.join(at,output)),{recursive:true});
fs.writeFileSync(path.join(at,output),doc);
