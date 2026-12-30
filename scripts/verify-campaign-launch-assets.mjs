import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const manifest=JSON.parse(await readFile(new URL('../docs/approved-campaign-logos.json',import.meta.url),'utf8'));
let failures=0;
for(const [name,meta] of Object.entries(manifest.assets)){
 try{const bytes=await readFile(new URL('../'+manifest.directory+'/'+name,import.meta.url));const digest=createHash('sha256').update(bytes).digest('hex');if(digest!==meta.sha256)throw Error('SHA-256 does not match approved master');console.log('PASS',name);}
 catch(e){failures++;console.error('BLOCKED',name,e.code==='ENOENT'?'missing file':e.message);}
}
const reelManifest=JSON.parse(await readFile(new URL('../docs/approved-campaign-reel.json',import.meta.url),'utf8'));
for(const [name,meta] of Object.entries({...reelManifest.assets,...reelManifest.localized_backgrounds,...reelManifest.date_list_photos})){
 const magic=meta.format;
 try{const b=await readFile(new URL('../public/assets/campaign/'+name,import.meta.url));if(magic==='mp4'?(b.length<12||b.toString('ascii',4,8)!=='ftyp'):(b.length<12||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'))throw Error('incorrect file format');if(b.length!==meta.bytes||createHash('sha256').update(b).digest('hex')!==meta.sha256)throw Error('Does not match the approved reel asset');console.log('PASS',name);}
 catch(e){failures++;console.error('BLOCKED',name,e.code==='ENOENT'?'missing file':e.message);}
}
if(failures){console.error(failures+' required campaign assets failed validation. DO NOT PROMOTE.');process.exitCode=1;}
