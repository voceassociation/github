import { createMLKEM768, createMLDSA65 } from '@oqs/liboqs-js';
import { createSlhDsaSha2192f as createSLHDSASHA2192f } from '@oqs/liboqs-js/sig';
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
