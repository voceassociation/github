import { createMLKEM768, createMLDSA65 } from '@oqs/liboqs-js';
import * as oqs from '@oqs/liboqs-js';
const createSLHDSASHA2192f = async () => {
  if(typeof oqs.createSLHDSASHA2192f === 'function') return oqs.createSLHDSASHA2192f();
  const mod = await import('@oqs/liboqs-js/sig');
  if(typeof mod.createSLHDSASHA2192f !== 'function') throw Error('FIPS 205 export unavailable; no legacy SPHINCS substitution');
  return mod.createSLHDSASHA2192f();
};
const equal=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);
const check=(ok)=>{if(!ok) throw Error('PQC self-test failed');};
export async function smoke(){
 const kem=await createMLKEM768();
 try {
  const {publicKey,secretKey}=kem.generateKeyPair();
  const {ciphertext,sharedSecret}=kem.encapsulate(publicKey);
  try {
   check(equal(sharedSecret,kem.decapsulate(ciphertext,secretKey)));
   const changed=ciphertext.slice(); changed[0]^=1;
   check(!equal(sharedSecret,kem.decapsulate(changed,secretKey)));
  } finally {secretKey.fill(0);sharedSecret.fill(0);}
 } finally {kem.destroy();}
 for(const create of [createMLDSA65,createSLHDSASHA2192f]){
  const sig=await create();
  try {
   const {publicKey,secretKey}=sig.generateKeyPair();
   try {
    const msg=new TextEncoder().encode('VOCE synthetic WASM self-test');
    const signature=sig.sign(msg,secretKey);
    check(sig.verify(msg,signature,publicKey));
    const altered=msg.slice(); altered[0]^=1;
    check(!sig.verify(altered,signature,publicKey));
   } finally {secretKey.fill(0);}
  } finally {sig.destroy();}
 }
 return {ML_KEM_768:'PASS',ML_DSA_65:'PASS',SLH_DSA_SHA2_192f:'PASS',scope:'synthetic functional test only'};
}
