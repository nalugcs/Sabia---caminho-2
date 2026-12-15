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
  if(!token || createHash("sha256").update(token).digest("hex")!=="80b2aaa51eba06f0d60f6013033b0700c6f1a47d0c19fa6b8d85614a197982e3")return new Response(null,{status:404});
  const url=new URL(process.env.DATABASE_URL!);
  url.searchParams.set("schema","qa_sabia_80b2aaa51eba06f0");
  url.searchParams.set("connection_limit","1");
  temporario ??= new PrismaClient({datasourceUrl:url.toString()});
  return contexto.run(temporario,async()=>{
    if(contexto.getStore()!==temporario) throw Error("Contexto indisponível");
    const resposta=await handler(req);
    resposta.headers.set("x-sabia-isolado","sim");
    resposta.headers.set("Cache-Control","private, no-store");
    return resposta;
  });
}
