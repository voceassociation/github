import {handlePublicMcp} from './voce-public-mcp.mjs';
const PATH=/^\/(?:api\/)?mcp\/*$/;
export default {fetch(request,env){if(!PATH.test(new URL(request.url).pathname))return new Response(null,{status:404,headers:{"cache-control":"no-store","x-content-type-options":"nosniff","x-robots-tag":"noindex"}});return handlePublicMcp(request,{ASSETS:env.ASSETS});}};

