import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { actors, DemoError } from './core.mjs';
import { createStore } from './store.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const host = '127.0.0.1';
const MIME = {html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8'};
const PUBLIC = new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/app.mjs','app.mjs']]);
const NO_CACHE = {
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
function respond(req,res,code,body,type='application/json; charset=utf-8') {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  res.writeHead(code,{...NO_CACHE,'Content-Type':type,'Content-Length':data.length});
  res.end(req.method==='HEAD' ? undefined : data);
}
function checkOrigin(req,server) {
  const p = server.address()?.port;
  const allowed = [`127.0.0.1:${p}`,`localhost:${p}`];
  if(!allowed.includes(req.headers.host)) throw new DemoError(403,'LOCAL_ONLY','이 데모는 로컬 주소에서만 동작합니다.');
  const origin = req.headers.origin;
  if ((origin && origin !== `http://${req.headers.host}`) || (req.method==='POST' && req.headers['sec-fetch-site']==='cross-site')) {
    throw new DemoError(403,'LOCAL_ONLY','외부 사이트에서 데모 API에 접근할 수 없습니다.');
  }
}
async function body(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')) throw new DemoError(415,'JSON_REQUIRED','JSON만 받습니다.');
  const limit=192000;
  if (Number(req.headers['content-length'])>limit) {req.resume(); throw new DemoError(413,'TOO_LARGE','데모 입력이 너무 큽니다.');}
  let size=0; const chunks=[];
  for await(const chunk of req){
    size+=chunk.length;
    if (size>limit) throw new DemoError(413,'TOO_LARGE','데모 입력이 너무 큽니다.');
    chunks.push(chunk);
  }
  let data;
  try { data=JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new DemoError(400,'INVALID_INPUT','읽을 수 없는 JSON입니다.'); }
  if(!data||typeof data!=='object'||Array.isArray(data)) throw new DemoError(400,'INVALID_INPUT','JSON 객체를 보내세요.');
  return data;
}
export function createDemoServer({ databaseFile=':memory:', beforeAuditedWrite }={}) {
  const store = createStore(databaseFile,{beforeAuditedWrite});
  const app=createServer(async(req,res)=>{
    let projectId;
    try{
      checkOrigin(req,app);
      const pathname=new URL(req.url,`http://${req.headers.host}`).pathname;
      if(['GET','HEAD'].includes(req.method)&&PUBLIC.has(pathname)){
        const f=PUBLIC.get(pathname);
        return respond(req,res,200,readFileSync(resolve(dir,'public',f)),MIME[f.split('.').at(-1)]);
      }
      if(req.method==='GET'&&pathname==='/api/projects') return respond(req,res,200,{actors,projects:store.projects()});
      if(req.method==='POST'&&pathname==='/api/projects') return respond(req,res,201,{project:store.create(await body(req))});
      const route = /^\/api\/projects\/([a-z0-9-]{1,55})(\/commands)?$/.exec(pathname);
      if(route){
        projectId=route[1];
        if(req.method==='GET'&&!route[2]){
          const p=store.get(projectId); if(p) return respond(req,res,200,{project:p});
        }
        if(req.method==='POST'&&route[2]){
          const b=await body(req),output=store.command(projectId,b);
          return respond(req,res,output.ticket&&!output.replayed?201:200,output);
        }
      }
      throw new DemoError(404,'NOT_FOUND','요청한 화면 또는 데모 데이터를 찾을 수 없습니다.');
    }catch(e){
      const err=e instanceof DemoError?e:new DemoError(500,'SERVER_ERROR','데모 서버에서 요청을 처리하지 못했습니다.');
      if(!(e instanceof DemoError)) console.error('Demo request failed:', e.name);
      if(res.headersSent||res.destroyed) return;
      let project;
      if(projectId && [400,403,409,503].includes(err.status)) {try {project=store.get(projectId);} catch { /* report the initial error */ }}
      respond(req,res,err.status,{error:{code:err.code,message:err.message,issues:err.issues},...(project?{project}:{})});
    }
  });
  app.requestTimeout=10000;
  app.headersTimeout=5000;
  app.on('close',()=>store.close());
  return app;
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const port=Number(process.env.PORT||8844);
  if(!Number.isSafeInteger(port)||port<1||port>65535) throw Error('PORT는 1~65535 사이의 정수여야 합니다.');
  const app=createDemoServer({databaseFile:process.env.ALF_DEMO_DB||resolve(dir,'.local/demo.sqlite3')});
  app.listen(port,host,()=>console.log(`ALF SC-07 demo: http://${host}:${port}/`));
  process.once('SIGINT',()=>app.close());
  process.once('SIGTERM',()=>app.close());
}
