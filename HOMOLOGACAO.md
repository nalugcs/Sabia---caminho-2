# Homologação do Sabiá

A branch de revisão tem implantação automática desabilitada. O build também recusa a referência dessa branch na Vercel. Valide o código localmente sem usar serviços, chaves ou dados reais.

## Executar em uma cópia limpa

Use Node 24, Bun 1.3.14, Python 3.9 ou superior e o Chromium do Playwright 1.61.1. Prepare o navegador com `bunx playwright@1.61.1 install chromium` se necessário.

```sh
python3 -B scripts/verificar.py --integracao
```

O verificador seleciona os arquivos de entrada, cria uma pasta temporária e restringe as variáveis herdadas. Instala as versões do lock antes de gerar o cliente Prisma e compilar os dois formatos do app. As ferramentas de integração são adicionadas apenas à cópia de teste. O PostgreSQL usa credenciais aleatórias e dados fictícios. Execute uma suíte por vez. Deixe livres as portas 3329, 3341, 3346, 3357, 3381, 3386, 3387, 55399, 55457, 55476, 55481 e 55482.

## Critérios

- Confirmar a entrada no celular, a revisão offline e a volta ao site.
- Distinguir zero minuto de campo vazio, rejeitar valores fora de 0 a 600 e preservar a diferença no CSV.
- Conferir nas duas abas que o primeiro envio de cada questionário é preservado. A repetição equivalente recebe 200. Uma resposta divergente recebe 409. Essa regra depende de aceite da pesquisa.
- Distribuir tentativas por dois servidores. Conferir a janela comum e a renovação do limite. A recuperação com código substituto exige confirmação após reconhecer a trilha. O código anterior é mantido até essa etapa. O ensaio não revoga sessões que já estejam abertas.
- Exigir a indicação de restauração concluída em ambiente sintético. Validar as dez lições de cada idioma, o painel e as três exportações.

## Antes de publicar

A migração aditiva de janelas de tentativas e convites deve anteceder o servidor atualizado. Separe prévia e produção, valide a configuração de proxy e avalie o efeito de endereços compartilhados em sala de aula. Não habilite SABIA_PROXY_CONFIAVEL em uma rede onde o cliente possa definir o cabeçalho de origem. Valide o canal de atendimento, consentimento, retificação, retenção e entrega privada antes de iniciar a coleta.

A integração não autoriza migração em produção nem emissão de códigos. Em caso de reversão, suspenda novas emissões e retorne ao build compatível com códigos longos. Mantenha as tabelas adicionadas e os códigos novos já aceitos. A versão anterior admite sobrescrita de questionários e usa limites por processo. Mantenha a coleta suspensa durante a reversão.
