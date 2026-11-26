# Portal de Gestão de Pessoas

Portal web de acompanhamento de admissões, período de experiência, avaliações de 45/90 dias, feedbacks de integração e pesquisa de integração, com:

- **Login individual** (Supabase Auth, e-mail e senha);
- **Dois perfis:** Gestão de Pessoas (acesso completo) e Gestor (somente os próprios setores);
- **Controle de acesso no servidor:** políticas de Row Level Security no Postgres. O gestor recebe apenas o recorte do seu setor, já sem campos confidenciais; a base completa nunca chega ao navegador dele;
- **Importação das planilhas Excel** pelo próprio portal (leitura feita no navegador; só os dados tratados vão para o banco);
- **Relatórios em PDF A4** que respeitam filtros e permissões;
- **Registro de acessos.**

> **Nenhum dado de colaborador fica neste repositório.** As planilhas e os PDFs estão no `.gitignore`. Os dados ficam apenas no banco Supabase, protegidos por RLS.

## Arquitetura

| Parte | Serviço | Arquivos |
|---|---|---|
| Site (HTML/CSS/JS estático) | Cloudflare Pages | `index.html`, `css/`, `js/`, `_headers` |
| Login e banco | Supabase | `supabase/schema.sql` |
| Código | GitHub | este repositório |

`js/parser.js` lê e trata as planilhas (normalização de nomes e setores, vínculo entre as duas planilhas por nome + data de admissão, situações *Concluído / Pendente / Não realizado / Sem registro / Não aplicável*, pontos de qualidade dos dados).

## Instalação

### 1. Supabase
1. Crie um projeto em <https://supabase.com> (região São Paulo, `sa-east-1`).
2. Em **SQL Editor**, rode todo o conteúdo de `supabase/schema.sql`.
3. Em **Authentication → URL Configuration**, coloque o endereço do site (ex.: `https://portal-gp.pages.dev`) em *Site URL* e em *Redirect URLs*.
4. Em **Project Settings → API**, copie a *Project URL* e a *anon / publishable key* para `js/config.js`.
   Nunca use a *service_role key* no site.

### 2. Cloudflare Pages
1. **Workers & Pages → Create → Pages → Connect to Git** e escolha este repositório.
2. *Framework preset:* **None** · *Build command:* vazio · *Build output directory:* `/`.
3. Cada `git push` na branch principal publica uma nova versão.

### 3. Primeiro acesso
1. Abra o site, clique em **Criar conta** e confirme o e-mail.
2. No SQL Editor do Supabase, torne-se Gestão de Pessoas:
   ```sql
   update public.perfis set papel = 'rh' where email = 'seu.email@empresa.com.br';
   ```
3. Entre no portal → **Importar planilhas** → arraste as planilhas de Experiência (uma por ano) e a de Acompanhamento das Avaliações → **Publicar atualização**.
4. Peça aos gestores que criem conta; libere cada um em **Usuários e acessos**, marcando os setores.

## Segurança
- Todas as tabelas têm RLS; o usuário anônimo não tem acesso a nenhuma tabela.
- Conta nova nasce como *aguardando liberação* e não lê nenhum dado.
- Só a Gestão de Pessoas altera perfis; gestor não consegue se promover, ler a base completa nem o recorte de outro gestor.
- `_headers` aplica Content-Security-Policy, bloqueio de iframe e `noindex`.
- Recomenda-se, no Supabase, exigir confirmação de e-mail e, se possível, restringir o cadastro ao domínio da empresa.
