/**
 * WorkIN - Repository Layer (dados em memória por hora, pronto para conectar Firebase/Firestore via API)
 * Segue injeção de dependência no construtor no padrão dev_nomad-main/repositories/userRepository.js.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};
  const { Empresa, Vaga, User } = global.WorkIN.Models;

  const DEFAULT_DATA_SOURCE = {
    setores: [
      { id: 'tec', nome: 'Tecnologia', query: '💻 Tecnologia', icon: 'fa-laptop-code', color: 'blue', foto: 'assets/img/setores/tecnologia.jpg', vagas: 184 },
      { id: 'ind', nome: 'Indústria', query: '⚙️ Metalúrgica e Indústria', icon: 'fa-industry', color: 'slate', foto: 'assets/img/setores/industria.jpg', vagas: 142 },
      { id: 'agro', nome: 'Agronegócio', query: '🌱 Agro e Agronegócio', icon: 'fa-seedling', color: 'green', foto: 'assets/img/setores/agronegocio.jpg', vagas: 118 },
      { id: 'saude', nome: 'Saúde', query: '🏥 Saúde', icon: 'fa-heart-pulse', color: 'rose', foto: 'assets/img/setores/saude.jpg', vagas: 96 },
      { id: 'design', nome: 'Design', query: '🎨 Design e Marketing', icon: 'fa-pen-nib', color: 'purple', foto: 'assets/img/setores/design.jpg', vagas: 74 },
      { id: 'log', nome: 'Logística', query: '📦 Logística e Transporte', icon: 'fa-truck-fast', color: 'amber', foto: 'assets/img/setores/logistica.jpg', vagas: 129 },
      { id: 'const', nome: 'Construção Civil', query: '🏗️ Construção Civil', icon: 'fa-helmet-safety', color: 'orange', foto: 'assets/img/setores/construcao.jpg', vagas: 88 },
      { id: 'edu', nome: 'Educação', query: '🎓 Educação', icon: 'fa-graduation-cap', color: 'indigo', foto: 'assets/img/setores/educacao.jpg', vagas: 65 },
      { id: 'alim', nome: 'Alimentação', query: '☕ Alimentação', icon: 'fa-utensils', color: 'gold', foto: 'assets/img/setores/alimentacao.jpg', vagas: 109 },
      { id: 'ener', nome: 'Energia Solar', query: '⚡ Energia e Sustentabilidade', icon: 'fa-solar-panel', color: 'teal', foto: 'assets/img/setores/energia.jpg', vagas: 82 }
    ],

    // Perfil institucional das empresas (bloco "Sobre a empresa" na busca de vagas)
    perfisEmpresas: {
      nexora: { fundacao: 2014, porte: 'Médio porte', colaboradores: '120+', destaque: 'Referência regional em software sob medida', cultura: 'Times pequenos, autonomia e trilha de carreira técnica.' },
      ferrovale: { fundacao: 1987, porte: 'Grande porte', colaboradores: '650+', destaque: 'Uma das maiores metalúrgicas de Matão', cultura: 'Segurança em primeiro lugar e formação interna de técnicos.' },
      agroverde: { fundacao: 2001, porte: 'Grande porte', colaboradores: '400+', destaque: 'Consultoria de safra em toda a região', cultura: 'Trabalho de campo, tecnologia agrícola e metas por safra.' },
      vitacare: { fundacao: 2009, porte: 'Médio porte', colaboradores: '180+', destaque: 'Atendimento ambulatorial com plantão 24h', cultura: 'Cuidado humanizado e educação continuada da equipe.' },
      pixelforge: { fundacao: 2018, porte: 'Pequeno porte', colaboradores: '35+', destaque: 'Estúdio de marca premiado no interior paulista', cultura: 'Criatividade com prazo, revisão em par e horário flexível.' },
      fastroute: { fundacao: 2006, porte: 'Grande porte', colaboradores: '520+', destaque: 'Frota própria com rotas em todo o estado', cultura: 'Operação organizada, pontualidade e bônus por produtividade.' },
      constrular: { fundacao: 1998, porte: 'Médio porte', colaboradores: '240+', destaque: 'Mais de 300 obras entregues na região', cultura: 'Equipes de obra unidas, segurança e crescimento por mérito.' },
      edunova: { fundacao: 2012, porte: 'Médio porte', colaboradores: '90+', destaque: 'Cursos técnicos e reforço escolar reconhecidos', cultura: 'Aprender ensinando, com planejamento pedagógico em grupo.' },
      urbanfood: { fundacao: 2016, porte: 'Médio porte', colaboradores: '160+', destaque: 'Rede de restaurantes em expansão regional', cultura: 'Ritmo de cozinha, trabalho em equipe e promoção interna.' },
      ecovolt: { fundacao: 2015, porte: 'Pequeno porte', colaboradores: '60+', destaque: 'Projetos solares para indústria e agro', cultura: 'Sustentabilidade na prática e metas comerciais claras.' }
    },

    // Equipe atual (4 integrantes, 2º Semestre 2026)
    equipe: [
      {
        numero: '01',
        iniciais: 'AB',
        nome: 'Alexander Leva Bueno',
        cargo: 'UI / UX e Front-End',
        foco: 'Interfaces e experiência de uso',
        bio: 'Cuida do visual das telas, dos padrões de layout e da parte de front-end para deixar o site fácil de usar no computador e no celular.'
      },
      {
        numero: '02',
        iniciais: 'EB',
        nome: 'Enzo Bambozzi',
        cargo: 'Documentação e Qualidade',
        foco: 'Conteúdo, testes e banner',
        bio: 'Organiza a documentação do projeto, revisa os fluxos de navegação e ajuda nos testes de usabilidade a cada sprint.'
      },
      {
        numero: '03',
        iniciais: 'LM',
        nome: 'Luiz Moura',
        cargo: 'Front-End e Arquitetura',
        foco: 'Estrutura do código e Sprints',
        bio: 'Desenvolve a estrutura em camadas do front-end, organiza o repositório no GitHub e acompanha o planejamento das sprints.'
      },
      {
        numero: '04',
        iniciais: 'WA',
        nome: 'Walter Araújo',
        cargo: 'Back-End e Banco de Dados',
        foco: 'Node.js, Express e Firebase/Firestore',
        bio: 'Constrói a estrutura de dados no Firebase e Firestore, a API em Node.js com Express e a parte de autenticação e regras do servidor.'
      }
    ],

    empresas: [
      new Empresa({
        id: 'nexora',
        nome: 'Nexora Systems',
        setor: 'Tecnologia',
        setorQuery: '💻 Tecnologia',
        logoUrl: 'assets/img/nexora-sf.png',
        cidade: 'Matão e Remoto',
        vagasAbertas: 14,
        descricao: 'Desenvolvimento de sistemas web, APIs e projetos em nuvem para empresas.'
      }),
      new Empresa({
        id: 'ferrovale',
        nome: 'FerroVale',
        setor: 'Metalúrgica e Indústria',
        setorQuery: '⚙️ Metalúrgica e Indústria',
        logoUrl: 'assets/img/ferrovale-sf.png',
        cidade: 'Matão, SP',
        vagasAbertas: 19,
        descricao: 'Usinagem, caldeiraria e manutenção de máquinas industriais.'
      }),
      new Empresa({
        id: 'agroverde',
        nome: 'AgroVerde Brasil',
        setor: 'Agronegócio',
        setorQuery: '🌱 Agro e Agronegócio',
        logoUrl: 'assets/img/agroverde-sf.png',
        cidade: 'Ribeirão Preto, SP',
        vagasAbertas: 11,
        descricao: 'Produção agrícola, acompanhamento de safra e consultoria de campo.'
      }),
      new Empresa({
        id: 'vitacare',
        nome: 'VitaCare Clínica',
        setor: 'Saúde',
        setorQuery: '🏥 Saúde',
        logoUrl: 'assets/img/vitacare-sf.png',
        cidade: 'Curitiba, PR',
        vagasAbertas: 8,
        descricao: 'Clínica médica com atendimento ambulatorial, exames e plantão.'
      }),
      new Empresa({
        id: 'pixelforge',
        nome: 'PixelForge',
        setor: 'Design e Marketing',
        setorQuery: '🎨 Design e Marketing',
        logoUrl: 'assets/img/pixelforge-sf.png',
        cidade: 'Remoto / BH',
        vagasAbertas: 7,
        descricao: 'Estúdio focado em design de interfaces, identidade visual e campanhas digitais.'
      }),
      new Empresa({
        id: 'fastroute',
        nome: 'FastRoute',
        setor: 'Logística',
        setorQuery: '📦 Logística e Transporte',
        logoUrl: 'assets/img/fastroute-sf.png',
        cidade: 'Guarulhos, SP',
        vagasAbertas: 16,
        descricao: 'Transporte rodoviário, distribuição de cargas e gestão de centros logísticos.'
      }),
      new Empresa({
        id: 'constrular',
        nome: 'Constrular',
        setor: 'Construção Civil',
        setorQuery: '🏗️ Construção Civil',
        logoUrl: 'assets/img/constrular-sf.png',
        cidade: 'Goiânia, GO',
        vagasAbertas: 12,
        descricao: 'Obras residenciais e comerciais, reformas estruturais e engenharia civil.'
      }),
      new Empresa({
        id: 'edunova',
        nome: 'EduNova Cursos',
        setor: 'Educação',
        setorQuery: '🎓 Educação',
        logoUrl: 'assets/img/edunova-sf.png',
        cidade: 'Florianópolis, SC',
        vagasAbertas: 6,
        descricao: 'Cursos técnicos, treinamentos online e formação voltada ao mercado.'
      }),
      new Empresa({
        id: 'urbanfood',
        nome: 'UrbanFood Express',
        setor: 'Alimentação',
        setorQuery: '☕ Alimentação',
        logoUrl: 'assets/img/urbanfood-sf.png',
        cidade: 'Rio de Janeiro, RJ',
        vagasAbertas: 15,
        descricao: 'Restaurantes urbanos, cozinha executiva e operação própria de entregas.'
      }),
      new Empresa({
        id: 'ecovolt',
        nome: 'EcoVolt Energia',
        setor: 'Energia Sustentável',
        setorQuery: '⚡ Energia e Sustentabilidade',
        logoUrl: 'assets/img/ecovolt-sf.png',
        cidade: 'Fortaleza, CE',
        vagasAbertas: 9,
        descricao: 'Projetos, instalação e manutenção de painéis solares residenciais e comerciais.'
      })
    ],

    vagas: [
      new Vaga({
        id: 'vaga-01',
        titulo: 'Desenvolvedor(a) Full Stack Pleno',
        empresaId: 'nexora',
        empresaNome: 'Nexora Systems',
        empresaLogo: 'assets/img/nexora-sf.png',
        area: 'Tecnologia',
        setorQuery: '💻 Tecnologia',
        modalidade: 'Remoto',
        contrato: 'PJ',
        localidade: 'Remoto, Brasil',
        salario: 'R$ 5.800 a R$ 7.400',
        horario: 'Segunda a sexta, 09h às 18h',
        contato: 'vagas@nexora.com.br',
        publicadaHa: 'Publicada hoje',
        tags: ['React', 'Node.js', 'Firestore', 'API REST'],
        destaque: true,
        descricao: 'Desenvolvimento e manutenção de aplicações web usando React, Node.js, Express e Firebase, trabalhando junto com o time de produto e back-end.',
        requisitos: ['Mínimo de 3 anos de experiência', 'Domínio de React e JavaScript', 'Node.js e criação de APIs REST', 'Experiência com bancos de dados SQL e NoSQL'],
        beneficios: ['Trabalho 100% remoto', 'Auxílio home office', 'Horário flexível', 'Bônus por entrega']
      }),
      new Vaga({
        id: 'vaga-02',
        titulo: 'Analista de Segurança da Informação',
        empresaId: 'nexora',
        empresaNome: 'Nexora Systems',
        empresaLogo: 'assets/img/nexora-sf.png',
        area: 'Tecnologia',
        setorQuery: '💻 Tecnologia',
        modalidade: 'Híbrido',
        contrato: 'CLT',
        localidade: 'Campinas, SP',
        salario: 'R$ 6.500 a R$ 8.200',
        horario: '08h às 17h',
        contato: 'vagas@nexora.com.br',
        publicadaHa: 'Há 1 dia',
        tags: ['LGPD', 'Pentest', 'Security+', 'CEH'],
        destaque: false,
        descricao: 'Execução de testes de intrusão em aplicações web, revisão de permissões de acesso e apoio na adequação dos sistemas à LGPD.',
        requisitos: ['Formação superior em TI ou Segurança', 'Conhecimento em CompTIA Security+ ou CEH', 'Experiência com LGPD e testes de intrusão'],
        beneficios: ['Plano de saúde e odontológico', 'Vale-alimentação de R$ 950', 'Auxílio para certificações', 'PLR anual']
      }),
      new Vaga({
        id: 'vaga-03',
        titulo: 'Operador(a) de Torno CNC',
        empresaId: 'ferrovale',
        empresaNome: 'FerroVale',
        empresaLogo: 'assets/img/ferrovale-sf.png',
        area: 'Indústria',
        setorQuery: '⚙️ Metalúrgica e Indústria',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Matão, SP',
        salario: 'R$ 3.900 a R$ 4.800',
        horario: '14h às 22h',
        contato: 'rh@ferrovale.ind.br',
        publicadaHa: 'Há 2 dias',
        tags: ['Torno CNC', 'Mecânica', 'Desenho Técnico'],
        destaque: true,
        descricao: 'Preparação e operação de tornos CNC, medição de peças com paquímetro e micrômetro e conferência de qualidade durante a produção.',
        requisitos: ['Curso técnico em Mecânica ou Usinagem', 'Leitura de desenho técnico', 'Mínimo de 2 anos de experiência em CNC'],
        beneficios: ['Refeitório no local', 'Transporte fretado', 'PLR anual', 'Convênio médico e farmácia']
      }),
      new Vaga({
        id: 'vaga-04',
        titulo: 'Engenheiro(a) Agrônomo(a)',
        empresaId: 'agroverde',
        empresaNome: 'AgroVerde Brasil',
        empresaLogo: 'assets/img/agroverde-sf.png',
        area: 'Agronegócio',
        setorQuery: '🌱 Agro e Agronegócio',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Ribeirão Preto, SP',
        salario: 'R$ 6.200 a R$ 8.000',
        horario: 'Horário comercial',
        contato: 'talentos@agroverde.com.br',
        publicadaHa: 'Há 1 dia',
        tags: ['Gestão Agrícola', 'CREA Ativo', 'Soja e Milho'],
        destaque: true,
        descricao: 'Acompanhamento de lavouras de soja e milho na região, recomendação de insumos, análise de solo e controle do calendário de safra.',
        requisitos: ['CREA ativo', 'Experiência com soja e milho', 'CNH categoria B', 'Disponibilidade para visitas em fazendas da região'],
        beneficios: ['Carro da empresa', 'PLR', 'Plano de saúde familiar', 'Previdência privada']
      }),
      new Vaga({
        id: 'vaga-05',
        titulo: 'Técnico(a) Agrícola',
        empresaId: 'agroverde',
        empresaNome: 'AgroVerde Brasil',
        empresaLogo: 'assets/img/agroverde-sf.png',
        area: 'Agronegócio',
        setorQuery: '🌱 Agro e Agronegócio',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Ribeirão Preto, SP',
        salario: 'R$ 3.200 a R$ 4.100',
        horario: '07h às 16h',
        contato: 'talentos@agroverde.com.br',
        publicadaHa: 'Há 3 dias',
        tags: ['Manejo', 'Monitoramento', 'Relatórios'],
        destaque: false,
        descricao: 'Monitoramento de pragas no campo, coleta de amostras de solo e preenchimento de relatórios semanais para a equipe técnica.',
        requisitos: ['Formação técnica em Agropecuária ou Agrícola', 'Pacote Office', 'Experiência com monitoramento de pragas'],
        beneficios: ['Vale-alimentação', 'Plano de saúde', 'Seguro de vida', 'Treinamentos técnicos']
      }),
      new Vaga({
        id: 'vaga-06',
        titulo: 'Analista de Exportação Agro',
        empresaId: 'agroverde',
        empresaNome: 'AgroVerde Brasil',
        empresaLogo: 'assets/img/agroverde-sf.png',
        area: 'Agronegócio',
        setorQuery: '🌱 Agro e Agronegócio',
        modalidade: 'Híbrido',
        contrato: 'CLT',
        localidade: 'São Paulo, SP',
        salario: 'R$ 5.400 a R$ 6.800',
        horario: '08h às 18h',
        contato: 'comex@agroverde.com.br',
        publicadaHa: 'Há 2 dias',
        tags: ['Comex', 'Inglês Fluente', 'Exportação'],
        destaque: false,
        descricao: 'Conferência de documentação aduaneira, emissão de certificados fitossanitários e contato com despachantes e clientes no exterior.',
        requisitos: ['Formação em Comércio Exterior ou área afim', 'Inglês fluente', 'Vivência com certificados fitossanitários'],
        beneficios: ['Modelo híbrido', 'Vale-refeição', 'Plano de saúde', 'Bônus anual']
      }),
      new Vaga({
        id: 'vaga-07',
        titulo: 'Enfermeiro(a) Plantonista',
        empresaId: 'vitacare',
        empresaNome: 'VitaCare Clínica',
        empresaLogo: 'assets/img/vitacare-sf.png',
        area: 'Saúde',
        setorQuery: '🏥 Saúde',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Curitiba, PR',
        salario: 'R$ 4.600 a R$ 5.600',
        horario: '12x36, 19h às 07h',
        contato: 'curriculos@vitacare.med.br',
        publicadaHa: 'Hoje',
        tags: ['COREN Ativo', 'BLS/ACLS', 'Triagem'],
        destaque: false,
        descricao: 'Atendimento em triagem, acompanhamento de pacientes no plantão noturno e apoio em procedimentos de emergência.',
        requisitos: ['COREN ativo', 'Certificações BLS/ACLS', 'Experiência em triagem e pronto atendimento'],
        beneficios: ['Adicional noturno e insalubridade', 'Plano de saúde', 'Vale-alimentação', 'Apoio psicológico']
      }),
      new Vaga({
        id: 'vaga-08',
        titulo: 'Recepcionista de Clínica',
        empresaId: 'vitacare',
        empresaNome: 'VitaCare Clínica',
        empresaLogo: 'assets/img/vitacare-sf.png',
        area: 'Saúde',
        setorQuery: '🏥 Saúde',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Curitiba, PR',
        salario: 'R$ 2.150 a R$ 2.600',
        horario: '08h às 17h',
        contato: 'curriculos@vitacare.med.br',
        publicadaHa: 'Há 3 dias',
        tags: ['Atendimento', 'Agendamentos', 'Informática'],
        destaque: false,
        descricao: 'Recepção de pacientes, marcação de consultas por telefone e WhatsApp, cadastro no sistema e liberação de guias de convênio.',
        requisitos: ['Boa comunicação', 'Noções de informática', 'Experiência em recepção ou clínicas é um diferencial'],
        beneficios: ['Vale-transporte', 'Vale-refeição', 'Convênio médico', 'Folga no aniversário']
      }),
      new Vaga({
        id: 'vaga-09',
        titulo: 'Diretor(a) de Arte / UI Designer',
        empresaId: 'pixelforge',
        empresaNome: 'PixelForge',
        empresaLogo: 'assets/img/pixelforge-sf.png',
        area: 'Design e Marketing',
        setorQuery: '🎨 Design e Marketing',
        modalidade: 'Remoto',
        contrato: 'PJ',
        localidade: 'Remoto, Belo Horizonte, MG',
        salario: 'R$ 4.800 a R$ 6.400',
        horario: '10h às 19h',
        contato: 'jobs@pixelforge.studio',
        publicadaHa: 'Há 1 dia',
        tags: ['Figma', 'Adobe CC', 'Design System', 'Campanhas'],
        destaque: true,
        descricao: 'Criação de layouts de sites, componentes no Figma e peças para campanhas digitais de clientes de diferentes setores.',
        requisitos: ['Portfólio com projetos de UI ou direção de arte', 'Domínio de Figma e Pacote Adobe', 'Experiência em agência ou estúdio'],
        beneficios: ['100% remoto', 'Horário flexível', 'Ajuda de custo para cursos', 'Folga no aniversário']
      }),
      new Vaga({
        id: 'vaga-10',
        titulo: 'Coordenador(a) de Frota',
        empresaId: 'fastroute',
        empresaNome: 'FastRoute',
        empresaLogo: 'assets/img/fastroute-sf.png',
        area: 'Logística',
        setorQuery: '📦 Logística e Transporte',
        modalidade: 'Híbrido',
        contrato: 'CLT',
        localidade: 'Guarulhos, SP',
        salario: 'R$ 4.900 a R$ 6.100',
        horario: '08h às 18h',
        contato: 'rh@fastroute.com.br',
        publicadaHa: 'Hoje',
        tags: ['Roteirização', 'Excel Avançado', 'Gestão de Frota'],
        destaque: true,
        descricao: 'Controle de manutenção preventiva dos veículos, planejamento de rotas regionais e acompanhamento dos prazos de entrega.',
        requisitos: ['Formação em Logística ou Administração', 'Excel avançado', 'Experiência com roteirização e controle de frota'],
        beneficios: ['Vale-alimentação', 'Plano de saúde', 'Wellhub', 'Bônus trimestral']
      }),
      new Vaga({
        id: 'vaga-11',
        titulo: 'Motorista Carreteiro',
        empresaId: 'fastroute',
        empresaNome: 'FastRoute',
        empresaLogo: 'assets/img/fastroute-sf.png',
        area: 'Logística',
        setorQuery: '📦 Logística e Transporte',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Guarulhos, SP',
        salario: 'R$ 4.200 a R$ 5.400',
        horario: 'Escala de viagens',
        contato: '(11) 99999-0000',
        publicadaHa: 'Há 2 dias',
        tags: ['CNH E', 'EAR', 'MOPP'],
        destaque: false,
        descricao: 'Transporte de cargas em rotas interestaduais com veículos rastreados e apoio da central operacional 24 horas.',
        requisitos: ['CNH categoria E com EAR', 'Curso MOPP atualizado', 'Experiência em estrada'],
        beneficios: ['Diárias de viagem', 'Seguro de vida', 'Plano médico e odontológico', 'Cesta básica']
      }),
      new Vaga({
        id: 'vaga-12',
        titulo: 'Auxiliar de Almoxarifado',
        empresaId: 'fastroute',
        empresaNome: 'FastRoute',
        empresaLogo: 'assets/img/fastroute-sf.png',
        area: 'Logística',
        setorQuery: '📦 Logística e Transporte',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Guarulhos, SP',
        salario: 'R$ 2.100 a R$ 2.550',
        horario: '22h às 06h',
        contato: 'rh@fastroute.com.br',
        publicadaHa: 'Há 4 dias',
        tags: ['Picking e Packing', 'Notas Fiscais', 'Estoque'],
        destaque: false,
        descricao: 'Conferência de notas fiscais, separação e embalagem de pedidos e contagem de estoque no turno da noite.',
        requisitos: ['Ensino médio completo', 'Organização e atenção na conferência', 'Experiência com separação de pedidos ajuda'],
        beneficios: ['Adicional noturno', 'Vale-transporte', 'Refeitório no local', 'Plano de carreira']
      }),
      new Vaga({
        id: 'vaga-13',
        titulo: 'Engenheiro(a) Civil',
        empresaId: 'constrular',
        empresaNome: 'Constrular',
        empresaLogo: 'assets/img/constrular-sf.png',
        area: 'Construção Civil',
        setorQuery: '🏗️ Construção Civil',
        modalidade: 'Híbrido',
        contrato: 'PJ',
        localidade: 'Goiânia, GO',
        salario: 'R$ 7.200 a R$ 9.500',
        horario: '08h às 18h',
        contato: 'rh@constrular.eng.br',
        publicadaHa: 'Há 2 dias',
        tags: ['CREA Ativo', 'SINAPI', 'Orçamentos'],
        destaque: false,
        descricao: 'Levantamento de custos, montagem de orçamentos com base na tabela SINAPI e acompanhamento técnico de licitações.',
        requisitos: ['Graduação em Engenharia Civil com CREA ativo', 'Domínio da tabela SINAPI', 'Experiência com licitações e obras'],
        beneficios: ['Trabalho híbrido', 'Bônus por conclusão de obra', 'Reembolso de quilometragem']
      }),
      new Vaga({
        id: 'vaga-14',
        titulo: 'Mestre de Obras',
        empresaId: 'constrular',
        empresaNome: 'Constrular',
        empresaLogo: 'assets/img/constrular-sf.png',
        area: 'Construção Civil',
        setorQuery: '🏗️ Construção Civil',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Goiânia, GO',
        salario: 'R$ 4.800 a R$ 6.000',
        horario: '07h às 17h',
        contato: 'rh@constrular.eng.br',
        publicadaHa: 'Há 3 dias',
        tags: ['Liderança', 'Cronograma', 'Segurança'],
        destaque: false,
        descricao: 'Coordenação das equipes no canteiro, acompanhamento do cronograma diário e conferência dos itens de segurança.',
        requisitos: ['Mínimo de 5 anos de experiência em obras', 'Leitura de projetos estruturais e arquitetônicos', 'Experiência liderando equipes'],
        beneficios: ['Vale-alimentação', 'Plano de saúde', 'Seguro de vida', 'Prêmio por prazo cumprido']
      }),
      new Vaga({
        id: 'vaga-15',
        titulo: 'Designer Instrucional EAD',
        empresaId: 'edunova',
        empresaNome: 'EduNova Cursos',
        empresaLogo: 'assets/img/edunova-sf.png',
        area: 'Educação',
        setorQuery: '🎓 Educação',
        modalidade: 'Remoto',
        contrato: 'CLT',
        localidade: 'Remoto, Florianópolis, SC',
        salario: 'R$ 3.800 a R$ 4.900',
        horario: '09h às 18h',
        contato: 'vemser@edunova.edu.br',
        publicadaHa: 'Há 1 dia',
        tags: ['EAD', 'Articulate', 'Didática'],
        destaque: false,
        descricao: 'Produção de roteiros de aulas, exercícios práticos e materiais para cursos técnicos online.',
        requisitos: ['Experiência com metodologias ativas', 'Conhecimento em Articulate Storyline ou Rise', 'Vivência em cursos EAD'],
        beneficios: ['100% remoto', 'Acesso gratuito aos cursos da plataforma', 'Plano de saúde', 'Vale-alimentação']
      }),
      new Vaga({
        id: 'vaga-16',
        titulo: 'Chefe de Cozinha',
        empresaId: 'urbanfood',
        empresaNome: 'UrbanFood Express',
        empresaLogo: 'assets/img/urbanfood-sf.png',
        area: 'Alimentação',
        setorQuery: '☕ Alimentação',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Rio de Janeiro, RJ',
        salario: 'R$ 4.500 a R$ 5.800',
        horario: '15h às 23h20',
        contato: 'curriculos@urbanfood.com.br',
        publicadaHa: 'Há 2 dias',
        tags: ['Gastronomia', 'Fichas Técnicas', 'Liderança'],
        destaque: false,
        descricao: 'Elaboração de cardápios executivos, coordenação da equipe de cozinha, controle de compras e padronização das receitas.',
        requisitos: ['Formação em Gastronomia', 'Experiência coordenando cozinha', 'Domínio de fichas técnicas'],
        beneficios: ['Refeição no local', 'Plano de saúde', 'Comissão por metas', 'Vale-transporte']
      }),
      new Vaga({
        id: 'vaga-17',
        titulo: 'Atendente de Salão',
        empresaId: 'urbanfood',
        empresaNome: 'UrbanFood Express',
        empresaLogo: 'assets/img/urbanfood-sf.png',
        area: 'Alimentação',
        setorQuery: '☕ Alimentação',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Rio de Janeiro, RJ',
        salario: 'R$ 1.950 a R$ 2.400',
        horario: '16h às 00h20',
        contato: 'curriculos@urbanfood.com.br',
        publicadaHa: 'Há 4 dias',
        tags: ['Atendimento', 'Salão', 'Primeiro Emprego'],
        destaque: false,
        descricao: 'Atendimento às mesas, anotação de pedidos e organização do salão durante o expediente noturno.',
        requisitos: ['Boa comunicação', 'Facilidade para trabalhar em equipe', 'Aberto para primeiro emprego'],
        beneficios: ['Refeição no local', 'Taxa de serviço compartilhada', 'Vale-transporte', 'Adicional noturno']
      }),
      new Vaga({
        id: 'vaga-18',
        titulo: 'Técnico(a) Instalador Solar',
        empresaId: 'ecovolt',
        empresaNome: 'EcoVolt Energia',
        empresaLogo: 'assets/img/ecovolt-sf.png',
        area: 'Energia Sustentável',
        setorQuery: '⚡ Energia e Sustentabilidade',
        modalidade: 'Presencial',
        contrato: 'CLT',
        localidade: 'Matão, SP',
        salario: 'R$ 3.600 a R$ 4.500',
        horario: '07h30 às 17h30',
        contato: 'rh@ecovolt.com.br',
        publicadaHa: 'Há 2 dias',
        tags: ['NR10', 'NR35', 'Fotovoltaicos'],
        destaque: true,
        descricao: 'Montagem, ligação elétrica e manutenção preventiva de sistemas fotovoltaicos em residências, comércios e indústrias.',
        requisitos: ['Curso técnico em Eletrotécnica ou área próxima', 'NR10 e NR35 em dia', 'Experiência com inversores e painéis solares'],
        beneficios: ['Adicional de periculosidade', 'Vale-refeição', 'Seguro de vida', 'Plano de carreira técnico']
      }),
      new Vaga({
        id: 'vaga-19',
        titulo: 'Consultor(a) de Vendas Técnicas',
        empresaId: 'ecovolt',
        empresaNome: 'EcoVolt Energia',
        empresaLogo: 'assets/img/ecovolt-sf.png',
        area: 'Energia Sustentável',
        setorQuery: '⚡ Energia e Sustentabilidade',
        modalidade: 'Híbrido',
        contrato: 'PJ',
        localidade: 'Fortaleza, CE',
        salario: 'R$ 4.000 + Comissões',
        horario: 'Horário comercial',
        contato: 'rh@ecovolt.com.br',
        publicadaHa: 'Há 3 dias',
        tags: ['Vendas B2B', 'Energia Solar', 'Consultoria'],
        destaque: false,
        descricao: 'Prospecção de empresas interessadas em reduzir custos de energia elétrica, elaboração de propostas comerciais e fechamento de contratos.',
        requisitos: ['Conhecimento em eficiência energética', 'Experiência em vendas B2B', 'Veículo próprio'],
        beneficios: ['Comissão sem teto', 'Ajuda de custo para combustível', 'Treinamento técnico']
      })
    ]
  };

  class WorkInRepository {
    constructor(dataSource = DEFAULT_DATA_SOURCE) {
      this.dataSource = dataSource;
      this.isHttp = false;
    }

    async getSetores() {
      return [...this.dataSource.setores];
    }

    async getEquipe() {
      return [...this.dataSource.equipe];
    }

    async getEmpresas() {
      return [...this.dataSource.empresas];
    }

    async getEmpresaById(id) {
      return this.dataSource.empresas.find((e) => e.id === id) || null;
    }

    async getPerfilEmpresa(id) {
      return (this.dataSource.perfisEmpresas || {})[id] || null;
    }

    /* ---------- Foto de perfil (DataURL no localStorage, separada do cadastro) ---------- */
    _fotoKey(email) {
      return `workin_foto_${String(email || '').toLowerCase()}`;
    }

    getFotoPerfilSync(email) {
      return localStorage.getItem(this._fotoKey(email)) || '';
    }

    async getFotoPerfil(email) {
      return this.getFotoPerfilSync(email);
    }

    async setFotoPerfil(email, dataUrl) {
      if (dataUrl) localStorage.setItem(this._fotoKey(email), dataUrl);
      else localStorage.removeItem(this._fotoKey(email));
      return dataUrl || '';
    }

    /* ---------- Candidatos em destaque (estrela da empresa) ---------- */
    _destaquesKey(empresaId) {
      return `workin_cand_destaques_${empresaId || 'geral'}`;
    }

    async getCandidatosDestaque(empresaId) {
      return this._readJSON(this._destaquesKey(empresaId), []);
    }

    async toggleCandidatoDestaque(candId, empresaId) {
      const list = this._readJSON(this._destaquesKey(empresaId), []);
      const idx = list.indexOf(candId);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(candId);
      localStorage.setItem(this._destaquesKey(empresaId), JSON.stringify(list));
      return list;
    }

    /* ---------- Vagas: catálogo fixo + vagas publicadas pelas empresas (mock local) ---------- */
    _readJSON(key, fallback) {
      try {
        return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
      } catch (e) {
        return fallback;
      }
    }

    _getVagaStatus() {
      return this._readJSON('workin_vagas_status', {}); // { vagaId: 'encerrada' | 'removida' }
    }

    _getVagaOverrides() {
      return this._readJSON('workin_vagas_overrides', {}); // { vagaId: { ...camposEditados } }
    }

    _getTodasVagasSync() {
      const criadas = this._readJSON('workin_vagas_mock', []).map((v) => new Vaga(v));
      const status = this._getVagaStatus();
      const overrides = this._getVagaOverrides();
      return [...criadas, ...this.dataSource.vagas].map((v) => {
        const merged = overrides[v.id] ? new Vaga({ ...v, ...overrides[v.id] }) : v;
        return Object.assign(merged, { status: status[v.id] || 'aberta' });
      });
    }

    async getTodasVagas() {
      return this._getTodasVagasSync();
    }

    /** Só vagas abertas aparecem para o público. */
    async getVagas() {
      return this._getTodasVagasSync().filter((v) => v.status === 'aberta');
    }

    async getVagasDestaque() {
      return this._getTodasVagasSync().filter((v) => v.status === 'aberta' && v.destaque);
    }

    async getVagaById(id) {
      return this._getTodasVagasSync().find((v) => v.id === id) || null;
    }

    async createVaga(data) {
      const list = this._readJSON('workin_vagas_mock', []);
      const vaga = new Vaga({ ...data, id: `vaga-u${Date.now()}` });
      list.unshift({ ...vaga });
      localStorage.setItem('workin_vagas_mock', JSON.stringify(list));
      return vaga;
    }

    async updateVaga(id, patch) {
      const list = this._readJSON('workin_vagas_mock', []);
      const idx = list.findIndex((v) => v.id === id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...patch, id };
        localStorage.setItem('workin_vagas_mock', JSON.stringify(list));
      } else {
        const overrides = this._getVagaOverrides();
        overrides[id] = { ...(overrides[id] || {}), ...patch };
        localStorage.setItem('workin_vagas_overrides', JSON.stringify(overrides));
      }
      return this.getVagaById(id);
    }

    async setVagaStatus(id, status) {
      const map = this._getVagaStatus();
      if (status === 'aberta') delete map[id];
      else map[id] = status;
      localStorage.setItem('workin_vagas_status', JSON.stringify(map));
    }

    async updateCandidaturaStatus(id, status) {
      const list = this._getCandidaturasSync();
      const c = list.find((x) => x.id === id);
      if (!c) return null;
      c.status = status;
      localStorage.setItem('workin_candidaturas_mock', JSON.stringify(list));
      return c;
    }

    _ensureSeedCandidaturas() {
      if (localStorage.getItem('workin_candidaturas_seeded') === '2') return;
      const existing = this._readJSON('workin_candidaturas_mock', []).filter(
        (c) => !String(c.id || '').startsWith('cand_seed_')
      );
      if (existing.length === 0) {
        const now = Date.now();
        const day = 86400000;
        const seeded = [
          {
            id: 'cand_seed_1',
            userId: 'usr_demo_candidato',
            vagaId: 'vaga-01',
            vagaTitulo: 'Desenvolvedor(a) Full Stack Pleno',
            empresaNome: 'Nexora Systems',
            nome: 'Luiz Moura',
            email: 'candidato@workin.com.br',
            telefone: '(16) 99123-4567',
            status: 'Em análise',
            enviadoEm: new Date(now - day * 1).toISOString()
          },
          {
            id: 'cand_seed_2',
            userId: 'usr_seed_camila',
            vagaId: 'vaga-01',
            vagaTitulo: 'Desenvolvedor(a) Full Stack Pleno',
            empresaNome: 'Nexora Systems',
            nome: 'Camila Ferreira',
            email: 'camila.ferreira@email.com',
            telefone: '(16) 99411-2280',
            status: 'Enviada',
            enviadoEm: new Date(now - day * 0.5).toISOString()
          },
          {
            id: 'cand_seed_3',
            userId: 'usr_seed_rafael',
            vagaId: 'vaga-02',
            vagaTitulo: 'Analista de Segurança da Informação',
            empresaNome: 'Nexora Systems',
            nome: 'Rafael Nogueira',
            email: 'rafael.nogueira@email.com',
            telefone: '(16) 98109-4412',
            status: 'Entrevista',
            enviadoEm: new Date(now - day * 2).toISOString()
          },
          {
            id: 'cand_seed_4',
            userId: 'usr_seed_beatriz',
            vagaId: 'vaga-02',
            vagaTitulo: 'Analista de Segurança da Informação',
            empresaNome: 'Nexora Systems',
            nome: 'Beatriz Almeida',
            email: 'beatriz.almeida@email.com',
            telefone: '(16) 99702-8831',
            status: 'Enviada',
            enviadoEm: new Date(now - day * 0.2).toISOString()
          }
        ];
        localStorage.setItem('workin_candidaturas_mock', JSON.stringify(seeded));
      }
      localStorage.setItem('workin_candidaturas_seeded', '2');
    }

    _dedupeCandidaturas(list) {
      const seen = new Set();
      return list.filter((c) => {
        const who = String(c.email || c.userId || '').trim().toLowerCase();
        const key = `${c.vagaId}::${who}`;
        if (!who || !c.vagaId) return true;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    _getCandidaturasSync(userId = null, userEmail = null) {
      this._ensureSeedCandidaturas();
      const raw = this._readJSON('workin_candidaturas_mock', []);
      const all = this._dedupeCandidaturas(raw);
      if (all.length !== raw.length) {
        localStorage.setItem('workin_candidaturas_mock', JSON.stringify(all));
      }
      if (!userId && !userEmail) return all;
      const normEmail = userEmail ? String(userEmail).trim().toLowerCase() : '';
      return all.filter(
        (c) =>
          (userId && c.userId === userId) ||
          (normEmail && String(c.email || '').trim().toLowerCase() === normEmail)
      );
    }

    async getCandidaturasLocal(userId = null, userEmail = null) {
      return this._getCandidaturasSync(userId, userEmail);
    }

    async saveCandidaturaLocal(payload) {
      const list = this._getCandidaturasSync();
      const normEmail = String(payload.email || '').trim().toLowerCase();
      const jaExiste = list.some(
        (c) =>
          c.vagaId === payload.vagaId &&
          ((payload.userId && c.userId === payload.userId) ||
            (normEmail && String(c.email || '').trim().toLowerCase() === normEmail))
      );
      if (jaExiste) {
        throw new Error('Você já se candidatou a esta vaga.');
      }
      list.unshift(payload);
      localStorage.setItem('workin_candidaturas_mock', JSON.stringify(list));
      return payload;
    }

    _favKey(userId) {
      return `workin_favoritos_${userId || 'visitante'}`;
    }

    _getFavoritosSync(userId = null) {
      return JSON.parse(localStorage.getItem(this._favKey(userId)) || '[]');
    }

    async getFavoritos(userId = null) {
      return this._getFavoritosSync(userId);
    }

    async toggleFavorito(vagaId, userId = null) {
      const favs = this._getFavoritosSync(userId);
      const idx = favs.indexOf(vagaId);
      if (idx >= 0) favs.splice(idx, 1);
      else favs.push(vagaId);
      localStorage.setItem(this._favKey(userId), JSON.stringify(favs));
      return favs;
    }

    getUsers() {
      const stored = JSON.parse(localStorage.getItem('workin_users_mock') || '[]');
      if (stored.length === 0) {
        const demoUsers = [
          {
            uid: 'usr_demo_candidato',
            nome: 'Luiz Moura (Demo)',
            email: 'candidato@workin.com.br',
            telefone: '(16) 99123-4567',
            cidade: 'Matão, SP',
            password: '123456',
            role: 'candidato',
            emailVerified: true,
            twoFactorEnabled: false,
            createdAt: new Date().toISOString()
          },
          {
            uid: 'usr_demo_empresa',
            nome: 'Nexora Systems RH',
            email: 'empresa@workin.com.br',
            telefone: '(16) 3382-1000',
            cidade: 'Matão, SP',
            password: '123456',
            role: 'empresa',
            empresaId: 'nexora',
            emailVerified: true,
            twoFactorEnabled: true,
            createdAt: new Date().toISOString()
          },
          {
            uid: 'usr_demo_admin',
            nome: 'Administração WorkIN',
            email: 'admin@workin.com.br',
            telefone: '(16) 3382-0000',
            cidade: 'Matão, SP',
            password: '123456',
            role: 'admin',
            emailVerified: true,
            twoFactorEnabled: true,
            createdAt: new Date().toISOString()
          }
        ];
        localStorage.setItem('workin_users_mock', JSON.stringify(demoUsers));
        return demoUsers;
      }
      if (!stored.some((u) => u.role === 'admin')) {
        stored.push({
          uid: 'usr_demo_admin', nome: 'Administração WorkIN', email: 'admin@workin.com.br',
          telefone: '(16) 3382-0000', cidade: 'Matão, SP', password: '123456', role: 'admin',
          emailVerified: true, twoFactorEnabled: true, createdAt: new Date().toISOString()
        });
      }
      stored.forEach((u) => {
        if (u.email === 'empresa@workin.com.br' && !u.empresaId) u.empresaId = 'nexora';
        if (u.role === 'admin' || u.role === 'empresa') u.twoFactorEnabled = true;
      });
      localStorage.setItem('workin_users_mock', JSON.stringify(stored));
      return stored;
    }

    async listUsersSafe() {
      return this.getUsers().map(({ password, ...safe }) => safe);
    }

    findUserByEmailSync(email) {
      return this.getUsers().find((u) => u.email.toLowerCase() === String(email || '').toLowerCase()) || null;
    }

    async findUserByEmail(email) {
      return this.findUserByEmailSync(email);
    }

    async createUser(userData) {
      const users = this.getUsers();
      const entity = new User(userData);
      const record = { ...entity, empresaId: userData.empresaId || null, password: userData.password };
      users.push(record);
      localStorage.setItem('workin_users_mock', JSON.stringify(users));
      return entity;
    }

    async updateUser(email, patch) {
      const users = this.getUsers();
      const idx = users.findIndex((u) => u.email.toLowerCase() === email.toLowerCase());
      if (idx < 0) return null;
      users[idx] = { ...users[idx], ...patch };
      localStorage.setItem('workin_users_mock', JSON.stringify(users));
      const { password, ...safeUser } = users[idx];
      const currentSession = this.getSessionUser();
      if (currentSession && currentSession.email.toLowerCase() === email.toLowerCase()) {
        const useLocal = Boolean(localStorage.getItem('workin_session_user'));
        this.setSessionUser(safeUser, useLocal);
      }
      return new User(safeUser);
    }

    /** remember=false guarda a sessão só na aba atual (sessionStorage), como "Manter conectado" desmarcado. */
    setSessionUser(user, remember = true) {
      localStorage.removeItem('workin_session_user');
      sessionStorage.removeItem('workin_session_user');
      if (!user) return;
      const { password, ...safe } = user;
      // Vagas salvas como visitante passam para a conta do candidato
      const guest = this._getFavoritosSync(null);
      if (guest.length && safe.role === 'candidato') {
        const merged = [...new Set([...this._getFavoritosSync(safe.uid), ...guest])];
        localStorage.setItem(this._favKey(safe.uid), JSON.stringify(merged));
        localStorage.removeItem(this._favKey(null));
      }
      (remember ? localStorage : sessionStorage).setItem('workin_session_user', JSON.stringify(safe));
    }

    getSessionUser() {
      const raw = sessionStorage.getItem('workin_session_user') || localStorage.getItem('workin_session_user');
      return raw ? JSON.parse(raw) : null;
    }
  }

  global.WorkIN.WorkInRepository = WorkInRepository;
  if (!global.WorkIN.CONFIG || global.WorkIN.CONFIG.USE_MOCK !== false) {
    global.WorkIN.repository = new WorkInRepository();
  }
})(window);
