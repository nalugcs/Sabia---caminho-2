import { validarIsolado } from "@/lib/db";
import { GET as rota0 } from "@/app/api/pesquisa/dados/route";
import { GET as rota1 } from "@/app/api/pesquisa/export/route";
import { POST as rota2 } from "@/app/api/registro/route";
import { POST as rota3 } from "@/app/api/trilha/avancar/route";
import { POST as rota4 } from "@/app/api/questionario/micro/route";
import { POST as rota5 } from "@/app/api/questionario/final/route";
import { POST as rota6 } from "@/app/api/licao/encerrar/route";
import { POST as rota7 } from "@/app/api/licao/mensagem/route";
import { POST as rota8 } from "@/app/api/licao/atividade/responder/route";
import { POST as rota9 } from "@/app/api/licao/iniciar/route";
import { POST as rota10 } from "@/app/api/licao/dica/route";
import { POST as rota11 } from "@/app/api/sessao/recuperar/route";
const rotas = new Map<string,(req:Request)=>Promise<Response>>([["GET pesquisa/dados",rota0],
["GET pesquisa/export",rota1],
["POST registro",rota2],
["POST trilha/avancar",rota3],
["POST questionario/micro",rota4],
["POST questionario/final",rota5],
["POST licao/encerrar",rota6],
["POST licao/mensagem",rota7],
["POST licao/atividade/responder",rota8],
["POST licao/iniciar",rota9],
["POST licao/dica",rota10],
["POST sessao/recuperar",rota11]]);

async function requisicao(req:Request){
  const rota=rotas.get(req.method+" "+new URL(req.url).pathname.slice("/api/validacao/".length));
  if (!rota) return new Response(null,{status:404});
  return validarIsolado(req,rota);
}
export { requisicao as GET, requisicao as POST };
