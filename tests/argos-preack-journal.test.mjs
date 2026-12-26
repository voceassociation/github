import test from 'node:test';
import assert from 'node:assert/strict';
import {makeQueueExchange} from '../scripts/argos-consume-transport.mjs';
function fixture(){
 const id='a'.repeat(64),expires=Date.now()+10000;
 const req={payload:JSON.stringify({id,expires}),signature:'a'.repeat(86)};
 const rec={payload:JSON.stringify({id,expires}),signature:'b'.repeat(86)};
 const msg={lease:'original',envelope:rec},event=[];
 const client={pushRequest:async()=>{event.push('push');return true},pullReceipt:async()=>msg,ackReceipt:async l=>{assert.equal(l,'original');event.push('ack');return true}};
 const j={persistRequest:async()=>{event.push('request');return true},persistReceipt:async x=>{event.push('receipt');assert.equal(x.lease,'original');assert.equal(x.raw,JSON.stringify(rec));return true},persistAck:async x=>{event.push('confirmed');assert.equal(x.lease,'original');return true}};
 return {req,rec,msg,event,client,j,options:{id,expires,verify:async()=>{event.push('verify');msg.lease='changed'}}};
}
test('verified receipt persisted before ACK; ACK evidence distinct',async()=>{const f=fixture();await makeQueueExchange(f.client,f.j)(f.req,f.options);assert.deepEqual(f.event,['request','push','verify','receipt','ack','confirmed'])});
test('receipt durability failure precludes ACK',async()=>{const f=fixture();f.j.persistReceipt=async()=>{f.event.push('failed journal');return false};await assert.rejects(makeQueueExchange(f.client,f.j)(f.req,f.options));assert.deepEqual(f.event,['request','push','verify','failed journal'])});
test('ambiguous ACK retains pre-ACK receipt, no confirmed or second push',async()=>{const f=fixture();f.client.ackReceipt=async()=>{f.event.push('ack unknown');throw Error('ambiguous')};await assert.rejects(makeQueueExchange(f.client,f.j)(f.req,f.options));assert.deepEqual(f.event,['request','push','verify','receipt','ack unknown'])});
