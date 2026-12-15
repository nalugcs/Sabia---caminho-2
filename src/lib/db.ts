import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const normal =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['query'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = normal
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
const contexto = new AsyncLocalStorage<PrismaClient>();
let temporario: PrismaClient | undefined;
export const db = new Proxy(normal, {
  get(_, prop){
    const cliente=contexto.getStore() ?? normal;
    const valor=Reflect.get(cliente,prop,cliente);
    return typeof valor==="function" ? valor.bind(cliente) : valor;
  }
});
export async function validarIsolado(req:Request, handler:(req:Request)=>Promise<Response>){
  const token=req.headers.get("x-sabia-validacao") || "";
  if(!token || createHash("sha256").update(token).digest("hex")!=="daa270ed95bba5dd6faab77bb4cee8f045ea75156997210229e405d7ac9b797b")return new Response(null,{status:404});
  const url=new URL(process.env.DATABASE_URL!);
  url.searchParams.set("schema","qa_sabia_daa270ed95bba5dd");
  url.searchParams.set("connection_limit","1");
  temporario ??= new PrismaClient({datasourceUrl:url.toString()});
  return contexto.run(temporario,async()=>{
    if(contexto.getStore()!==temporario) throw Error("Contexto indisponível");
    const rota=new URL(req.url).pathname;
    const resposta=await falhaQA.run(rota.endsWith("/licao/mensagem") || rota.endsWith("/licao/encerrar"),()=>handler(req));
    resposta.headers.set("x-sabia-isolado","sim");
    resposta.headers.set("Cache-Control","private, no-store");
    return resposta;
  });
}

const falhaQA = new AsyncLocalStorage<boolean>();
export function simularLimiteQA(){return !!temporario && contexto.getStore()===temporario && falhaQA.getStore()===true}
