// Copyright 2026 VOCE Association
// SPDX-License-Identifier: Apache-2.0
// VOCE Quantum Gateway: local research reference and portable circuit; no remote network or billing.
import {evaluate,readGraphFile} from "./voce_quantum_eval.mjs";
import {pathToFileURL} from "node:url";
const PROVIDERS={
  "ibm-quantum": {
    "sdk": "qiskit / qiskit-ibm-runtime",
    "documentation": "https://quantum.cloud.ibm.com/docs/en/ibm-quantum-platform/plans-overview",
    "activation": "Authorized IBM Open Plan instance, credentials in a private secret store, verified remaining quota and terms; hardware adapter not implemented."
  },
  "aws-braket": {
    "sdk": "amazon-braket-sdk",
    "documentation": "https://aws.amazon.com/braket/pricing/",
    "activation": "LocalSimulator is free; remote execution requires authorized account, explicit funding approval and cost controls. Cloud adapter not implemented."
  },
  "origin-quantum": {
    "sdk": "pyqpanda3.qcloud",
    "documentation": "https://qcloud.originqc.com.cn/document/pyqpanda3-docs/en/tutorial/quantum-cloud-user-guide",
    "activation": "Authorized QCloud account, approved data region and terms, verified quota and API credentials; cloud adapter not implemented."
  }
};
function validateProvider(provider){
 if(!["local-cpu","ibm-quantum","aws-braket","origin-quantum"].includes(provider))throw Error("Unknown provider");
}
function plan(provider,reference){
 const {vertices,edges}=reference;
 const {gamma,beta}=reference.quantum;
 const qasm=["OPENQASM 2.0;",'include "qelib1.inc";',`qreg q[${vertices}];`,`creg c[${vertices}];`];
 for(let i=0;i<vertices;i++)qasm.push(`h q[${i}];`);
 for(const [a,b] of edges)qasm.push(`cx q[${a}],q[${b}];`,`rz(${-gamma}) q[${b}];`,`cx q[${a}],q[${b}];`);
 for(let i=0;i<vertices;i++)qasm.push(`rx(${2*beta}) q[${i}];`);
 for(let i=0;i<vertices;i++)qasm.push(`measure q[${i}] -> c[${i}];`);
 return {schema:"voce.quantum.gateway.v1",requestedProvider:provider,executedProvider:"local-cpu",status:provider==="local-cpu"?"local-reference-completed":"local-reference-completed-remote-not-connected",scope:"research and teaching only; no patient or genomic records; no clinical validation",remoteSubmission:false,providerCalls:0,additionalProviderCost:0,remoteActivation:provider==="local-cpu"?null:PROVIDERS[provider],reference,portableCircuit:{format:"OpenQASM 2.0",text:qasm.join("\n"),note:"Ideal QAOA p=1 circuit, parameters selected by local grid. Provider-specific compilation and validation required; not submitted."}};
}
export function routeQuantum(provider,job){validateProvider(provider); return plan(provider,evaluate(job));}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [provider,path]=process.argv.slice(2);
  if(process.argv.length!==4||!provider||!path)throw Error("Usage: node voce_quantum_gateway.mjs PROVIDER TASK.json (max 8192 bytes)");
  validateProvider(provider);
  console.log(JSON.stringify(routeQuantum(provider,await readGraphFile(path)),null,2));
 }catch(e){console.error(e.message);process.exitCode=1;}
}

