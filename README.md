Durante Odonto

Acesse: https://durante-odonto.vercel.app/

Sistema web para uma clínica odontológica fictícia: site institucional, solicitação de agendamento e painel administrativo da agenda. É um projeto de estudo.

Objetivos
Praticar um fluxo completo, do formulário ao banco de dados.
Resolver disponibilidade de horários sem reserva duplicada.
Experimentar desenvolvimento orientado a especificações (SDD) com mais de uma IA no mesmo workspace, usando o Orca.
Funcionalidades
Site responsivo com procedimentos e equipe.
Solicitação de agendamento com procedimento, data, horário e dentista opcional.
Painel para aprovar ou recusar solicitações, trocar o dentista e gerenciar dentistas e procedimentos.
Área administrativa (/admin)

Área restrita para a clínica organizar os atendimentos: ver a agenda por data e dentista, aprovar ou recusar solicitações pendentes, trocar o dentista atribuído e gerenciar dentistas (com expediente semanal) e procedimentos. O bloqueio de horários já existe na API, ainda sem tela no painel.

Autenticação: o acesso é feito com e-mail e senha de um único administrador. A senha é guardada apenas como hash bcrypt. Após o login, a API cria um token JWT válido por 8 horas, enviado em cookie HttpOnly e SameSite=Strict (e Secure em produção). As demais rotas administrativas exigem esse cookie, e o login aceita até 5 tentativas a cada 5 minutos.

Acesso de demonstração

Entre em https://durante-odonto.vercel.app/admin com:

E-mail: admin@example.com
Senha: duranteodonto2026

O ambiente é público e compartilhado: os dados podem ser alterados por qualquer visitante. A clínica é fictícia, então não informe dados pessoais reais no formulário.

Tecnologias
Camada	Ferramentas
Front-end	React 19, Vite, Tailwind CSS, React Router
Back-end	Node.js, Express 5
Banco de dados	MongoDB, Mongoose
Segurança	JWT, bcrypt, Helmet, CORS, rate limiting
Logs, testes e deploy	Pino, Node.js Test Runner, Vercel
Decisões
Aprovação manual: toda solicitação começa como pendente e já segura o horário.
Índice único contra reserva dupla: cada agendamento ocupa blocos de 30 minutos, e o índice em dentistaId + slots faz o próprio banco barrar conflitos, mesmo com requisições simultâneas.
Transições de status controladas: pendente pode virar aprovado, recusado ou cancelado; aprovado pode virar cancelado ou concluido.
Dentista opcional: sem preferência, o back-end atribui um profissional livre.
Duração copiada no agendamento: mudar o catálogo não altera o que já foi marcado.
Sessão em cookie HttpOnly: o token não fica acessível ao JavaScript da página.
Desenvolvimento com Orca

O projeto foi desenvolvido com orquestração de agentes de IA no Orca, em um mesmo workspace. Cada agente tinha um papel:

Agente	Papel
Orquestrador	recebe o objetivo e delega as tarefas
Programador	escreve o código
Revisor	revisa o que foi escrito
Pesquisador	busca informações para apoiar as decisões

Os arquivos de contexto registram as regras e decisões do produto, para que os agentes não dependam do histórico de uma conversa.

Como executar

Requisitos: Node.js 20+ (confira a versão exigida pelo Vite), npm e MongoDB.

bash
npm install
cp .env.example backend/.env   # no Windows: copy .env.example backend\.env
npm run admin:hash             # gera o hash da senha do administrador

Em backend/.env, configure MONGODB_URI, JWT_SECRET (32+ caracteres), ADMIN_EMAIL e ADMIN_PASSWORD_HASH. Depois, em dois terminais:

bash
npm run server:dev   # API em http://localhost:3000
npm run dev          # site em http://localhost:5173

Outros comandos: npm run build, npm run lint e npm run test:backend.

API
Rota	Acesso
GET /api/procedimentos, GET /api/dentistas	público
GET /api/agendamentos/disponiveis, POST /api/agendamentos	público
/admin/login	público
/admin/procedimentos, /admin/dentistas, /admin/agendamentos, /admin/bloqueios	administrador
GET /api/health, GET /api/health/ready	monitoramento
Próximos passos
Integração com a API do WhatsApp para avisar o paciente sobre mudanças de status.
