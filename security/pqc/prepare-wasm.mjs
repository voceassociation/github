import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('./node_modules/@oqs/liboqs-js/',import.meta.url);
if(!process.argv.includes('--edge-only')) for(const [kind,algo] of [['kem/ml-kem','ml-kem-768'],['sig/ml-dsa','ml-dsa-65'],['sig/slh-dsa','slh-dsa-sha2-192f']]){
 const file=new URL('src/algorithms/'+kind+'/'+algo+'.js',root);
 const source=await readFile(file,'utf8');
 const replacement="async function loadModule() { const module = await import('../../../../dist/"+algo+".min.js'); return module.default; }";
 const patched=source.replace(/async function loadModule\(\)\s*\{[\s\S]*?\n\}/,replacement);
 if(patched===source || !source.includes('import(modulePath)')) throw Error('Unexpected upstream loader: '+algo);
 await writeFile(file,patched);
 console.log('Static loader: '+algo);
}

if(process.argv.includes('--edge') || process.argv.includes('--edge-only')){
 for(const [kind,algo] of [['kem/ml-kem','ml-kem-768'],['sig/ml-dsa','ml-dsa-65'],['sig/slh-dsa','slh-dsa-sha2-192f']]){
  const file=new URL('src/algorithms/'+kind+'/'+algo+'.js',root);
  const factory=(await import(new URL('dist/'+algo+'.min.js',root))).default;
  const original=WebAssembly.instantiate;
  let bytes;
  WebAssembly.instantiate=async function(input,imports){
   if(input instanceof ArrayBuffer || ArrayBuffer.isView(input)) bytes=Buffer.from(input instanceof ArrayBuffer?new Uint8Array(input):new Uint8Array(input.buffer,input.byteOffset,input.byteLength));
   return original.call(WebAssembly,input,imports);
  };
  try { await factory(); } finally { WebAssembly.instantiate=original; }
  if(!bytes || bytes.readUInt32LE(0)!==0x6d736100) throw Error('No valid WASM binary captured: '+algo);
  await writeFile(new URL('dist/'+algo+'.worker.wasm',root),bytes);
  const source=await readFile(file,'utf8');
  const patched=source.replace(/await moduleFactory\(\)/,'await moduleFactory({instantiateWasm(imports, receive){ const instance = new WebAssembly.Instance(edgeWasm, imports); receive(instance, edgeWasm); return instance.exports; }})');
  if(patched===source) throw Error('Unexpected factory invocation: '+algo);
  await writeFile(file,"import edgeWasm from '../../../../dist/"+algo+".worker.wasm';\n"+patched);
  console.log('Precompiled Worker binary: '+algo+' '+bytes.length+' bytes');
 }
}
