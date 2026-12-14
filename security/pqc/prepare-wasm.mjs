import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('./node_modules/@oqs/liboqs-js/',import.meta.url);
for(const [kind,algo] of [['kem/ml-kem','ml-kem-768'],['sig/ml-dsa','ml-dsa-65'],['sig/slh-dsa','slh-dsa-sha2-192f']]){
 const file=new URL('src/algorithms/'+kind+'/'+algo+'.js',root);
 const source=await readFile(file,'utf8');
 const replacement="async function loadModule() { const module = await import('../../../../dist/"+algo+".min.js'); return module.default; }";
 const patched=source.replace(/async function loadModule\(\)\s*\{[\s\S]*?\n\}/,replacement);
 if(patched===source || !source.includes('import(modulePath)')) throw Error('Unexpected upstream loader: '+algo);
 await writeFile(file,patched);
 console.log('Static loader: '+algo);
}
