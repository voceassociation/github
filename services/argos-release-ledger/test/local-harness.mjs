// Test-only entrypoint: never referenced by production config.
export {ArgosReleaseLedger} from "../src/worker.mjs";
export default {async fetch(request,env){
  const url=new URL(request.url);
  if(url.hostname!=="127.0.0.1" || env.ARGOS_EXPECTED_ENVIRONMENT!=="local-test")return new Response("not found",{status:404});
  const stub=env.ARGOS_LEDGER.get(env.ARGOS_LEDGER.idFromName("release-ledger"));
  if(url.pathname==="/ready")return new Response("ready");
  if(url.pathname==="/status")return Response.json(await stub.receiptStatus(url.searchParams.get("id")));
  if(url.pathname==="/consume"&&request.method==="POST")return Response.json(await stub.consume(await request.json()));
  return new Response("not found",{status:404});
}};
