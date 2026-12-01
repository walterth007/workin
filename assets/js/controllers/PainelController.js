/**
 * WorkIN - PainelController
 * Portal operacional dedicado para cada perfil (Candidato, Empresa e Admin).
 * Assincrono (async/await), seguro contra XSS via AppChrome e com busca sem perda de foco.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  const TABS = {
    candidato: [
      { id: 'candidaturas', icon: 'fa-paper-plane', label: 'Minhas candidaturas' },
      { id: 'salvas', icon: 'fa-bookmark', label: 'Vagas salvas' },
      { id: 'conta', icon: 'fa-user', label: 'Meus dados' }
    ],
    empresa: [
      { id: 'inicio', icon: 'fa-house', label: 'Início' },
      { id: 'vagas', icon: 'fa-briefcase', label: 'Minhas vagas' },
      { id: 'candidatos', icon: 'fa-users', label: 'Candidatos' },
      { id: 'publicar', icon: 'fa-plus', label: 'Publicar vaga' },
      { id: 'conta', icon: 'fa-building', label: 'Dados da empresa' }
    ],
    admin: [
      { id: 'geral', icon: 'fa-house', label: 'Início' },
      { id: 'usuarios', icon: 'fa-users-gear', label: 'Usuários' },
      { id: 'moderacao', icon: 'fa-shield-halved', label: 'Vagas' },
      { id: 'empresas', icon: 'fa-building', label: 'Empresas' }
    ]
  };

  const ROLE_INFO = {
    candidato: {
      title: 'Área do candidato',
      sub: 'Acompanhe o andamento das suas candidaturas e as vagas salvas.'
    },
    empresa: {
      title: 'Portal da empresa',
      sub: 'Publique oportunidades, gerencie suas vagas e avalie candidatos.'
    },
    admin: {
      title: 'Administração WorkIN',
      sub: 'Gerencie contas de usuários, empresas parceiras e moderação de vagas.'
    }
  };

  const STATUS_CAND = ['Enviada', 'Em análise', 'Entrevista', 'Aprovado', 'Recusado'];

  class PainelController {
    constructor(service = global.WorkIN.service, chrome = global.WorkIN.chrome) {
      this.service = service;
      this.chrome = chrome;
      this.tab = null;
      this.filters = {
        candVaga: 'todas',
        candStatus: 'todos',
        userBusca: '',
        userRole: 'todos',
        vagaBusca: '',
        vagaStatus: 'todas',
        candDestaque: false
      };
      this.expandedVagaId = null;
      this.editingVagaId = null;
      this.showNewUserForm = false;
      this._cachedAdminUsers = [];
      this._cachedAdminVagas = [];
      this._renderSeq = 0;
    }

    async init() {
      this.chrome.bindChrome();
      this.user = this.service.obterUsuarioLogado();
      if (!this.user) {
        location.replace('login.html?next=painel.html');
        return;
      }

      this.syncTabFromHash();
      this.renderHeader();
      await this.render();

      window.addEventListener('hashchange', async () => {
        const atual = this.service.obterUsuarioLogado();
        if (!atual) {
          location.replace('login.html?next=painel.html');
          return;
        }
        const trocou = !this.user || atual.role !== this.user.role || atual.email !== this.user.email;
        this.user = atual;
        if (trocou) this.renderHeader();
        this.syncTabFromHash();
        await this.render();
      });
    }

    syncTabFromHash() {
      const abas = TABS[this.user.role] || TABS.candidato;
      const hash = (location.hash || '').replace('#', '');
      this.tab = abas.some((t) => t.id === hash) ? hash : abas[0].id;
    }

    renderHeader() {
      const info = ROLE_INFO[this.user.role] || ROLE_INFO.candidato;
      const cleanName = String(this.user.nome || '').replace(/\(.*?\)/g, '').trim();
      document.title = `${info.title} | WorkIN`;
      document.querySelector('.painel-hero')?.setAttribute('data-role', this.user.role);

      document.getElementById('painelHeader').innerHTML = `
        <div>
          <h1>${this.esc(cleanName)}</h1>
          <p>${this.esc(info.title)} · ${this.esc(info.sub)}</p>
        </div>
        <div class="painel-header-actions">
          ${this.user.role === 'empresa' ? '<button type="button" class="btn btn-accent btn-sm" data-goto-header="publicar"><i class="fa-solid fa-plus"></i> Nova vaga</button>' : ''}
          ${this.user.role === 'candidato' ? '<a href="vagas.html" class="btn btn-accent btn-sm"><i class="fa-solid fa-magnifying-glass"></i> Buscar vagas</a>' : ''}
          <button type="button" class="btn btn-outline-light btn-sm" id="btnSair">
            <i class="fa-solid fa-arrow-right-from-bracket"></i> Sair
          </button>
        </div>
      `;

      document.getElementById('btnSair')?.addEventListener('click', () => {
        this.service.sair();
        location.href = 'index.html';
      });
      document.querySelector('[data-goto-header]')?.addEventListener('click', async (e) => {
        const dest = e.currentTarget.getAttribute('data-goto-header');
        if (dest === 'publicar') this.editingVagaId = null;
        this.tab = dest;
        history.replaceState(null, '', `#${dest}`);
        await this.render();
      });
    }

    async renderTabs() {
      const counts = await this.tabCounts();
      const nav = document.getElementById('painelTabs');
      if (!nav) return;
      nav.innerHTML = (TABS[this.user.role] || TABS.candidato)
        .map(
          (t) => `<button type="button" class="painel-tab ${t.id === this.tab ? 'active' : ''}" data-tab="${t.id}">
            <i class="fa-solid ${t.icon}"></i>
            <span>${t.label}</span>
            ${counts[t.id] !== undefined && counts[t.id] > 0 ? `<span class="count">${counts[t.id]}</span>` : ''}
          </button>`
        )
        .join('');

      nav.querySelectorAll('[data-tab]').forEach((b) =>
        b.addEventListener('click', async () => {
          this.editingVagaId = null;
          this.tab = b.getAttribute('data-tab');
          history.replaceState(null, '', `#${this.tab}`);
          global.WorkIN.navSession?.render();
          await this.render();
        })
      );

      nav.querySelector('.painel-tab.active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }

    async tabCounts() {
      const r = this.user.role;
      if (r === 'candidato') {
        const [cands, favs] = await Promise.all([this.service.listarCandidaturas(), this.service.obterFavoritos()]);
        return { candidaturas: cands.length, salvas: favs.length };
      }
      if (r === 'empresa') {
        const [vagas, cands] = await Promise.all([this.service.listarVagasDaEmpresa(), this.service.listarCandidatosDaEmpresa()]);
        return {
          vagas: vagas.length,
          candidatos: cands.filter((c) => c.status === 'Enviada').length
        };
      }
      if (r === 'admin') {
        const [users, vagas, emps] = await Promise.all([
          this.service.listarUsuarios(),
          this.service.listarTodasVagas(),
          this.service.listarEmpresas()
        ]);
        return { usuarios: users.length, moderacao: vagas.length, empresas: emps.length };
      }
      return {};
    }

    async render() {
      const seq = ++this._renderSeq;
      this.user = this.service.obterUsuarioLogado();
      if (!this.user) {
        location.replace('login.html?next=painel.html');
        return;
      }
      const abas = TABS[this.user.role] || TABS.candidato;
      if (!abas.some((t) => t.id === this.tab)) {
        this.tab = abas[0].id;
        this.renderHeader();
      }
      await this.renderTabs();
      const views = {
        inicio: () => this.viewInicioEmpresa(),
        candidaturas: () => this.viewCandidaturas(),
        salvas: () => this.viewSalvas(),
        conta: () => this.viewConta(),
        vagas: () => this.viewVagasEmpresa(),
        candidatos: () => this.viewCandidatos(),
        publicar: () => this.viewPublicar(),
        geral: () => this.viewGeral(),
        usuarios: () => this.viewUsuarios(),
        moderacao: () => this.viewModeracao(),
        empresas: () => this.viewEmpresasAdmin()
      };
      const html = views[this.tab] ? await views[this.tab]() : '';
      if (seq !== this._renderSeq) return;

      const content = document.getElementById('painelContent');
      content.innerHTML = html;
      if (this._lastTab !== this.tab) {
        this._lastTab = this.tab;
        content.classList.remove('is-entering');
        void content.offsetWidth;
        content.classList.add('is-entering');
        clearTimeout(this._enterT);
        this._enterT = setTimeout(() => content.classList.remove('is-entering'), 900);
      }
      this._popStar = null;
      this.bindContent();
    }

    /* ==================== CANDIDATO ==================== */
    async viewCandidaturas() {
      const [cands, favs] = await Promise.all([this.service.listarCandidaturas(), this.service.obterFavoritos()]);
      const emAndamento = cands.filter((c) => c.status === 'Em análise' || c.status === 'Entrevista').length;
      const aprovadas = cands.filter((c) => c.status === 'Aprovado').length;

      const strip = this.kpiStrip([
        { icon: 'fa-paper-plane', tone: 'blue', label: 'Candidaturas enviadas', value: cands.length },
        { icon: 'fa-hourglass-half', tone: 'amber', label: 'Em processo', value: emAndamento, note: 'em análise ou entrevista' },
        { icon: 'fa-circle-check', tone: 'green', label: 'Aprovadas', value: aprovadas },
        { icon: 'fa-bookmark', tone: 'gold', label: 'Vagas salvas', value: favs.length }
      ]);

      if (!cands.length) {
        return (
          strip +
          this.block(
            'Minhas candidaturas',
            'Quando você se candidatar a uma vaga, o acompanhamento aparece aqui.',
            this.empty('fa-paper-plane', 'Você ainda não enviou nenhuma candidatura.', '<a href="vagas.html" class="btn btn-primary btn-sm">Explorar vagas</a>')
          )
        );
      }

      const vagasMap = new Map();
      await Promise.all(
        [...new Set(cands.map((c) => c.vagaId))].map(async (id) => {
          vagasMap.set(id, await this.service.obterVaga(id));
        })
      );

      return (
        strip +
        this.block(
          'Minhas candidaturas',
          'Status atualizado conforme a empresa avança a triagem.',
          `${this.statusLegend()}<div class="flat-list zebra-rows">${cands
            .map((c) => {
              const vaga = vagasMap.get(c.vagaId);
              const sx = this.service.obterVisualSetor(vaga?.area || '');
              const st = c.status || 'Enviada';
              return `<div class="flat-row cand-track-row">
                <span class="row-icon sx--${sx.key}" title="${this.esc(sx.label)}"><i class="fa-solid ${sx.icon}"></i></span>
                <div class="flat-row-main">
                  <strong>${this.esc(c.vagaTitulo)}</strong>
                  <small><i class="fa-regular fa-building"></i> ${this.esc(c.empresaNome)} <span class="dot-sep"></span> <i class="fa-regular fa-calendar"></i> enviada em ${this.date(c.enviadoEm)}</small>
                  ${this.etapaProgress(st)}
                </div>
                <div class="flat-row-actions">
                  ${this.statusTag(st)}
                  <a class="btn btn-outline btn-sm" href="vagas.html?vaga=${encodeURIComponent(c.vagaId)}"><i class="fa-regular fa-eye"></i> Ver vaga</a>
                </div>
              </div>`;
            })
            .join('')}</div>`
        )
      );
    }

    async viewSalvas() {
      const [ids, cands] = await Promise.all([this.service.obterFavoritos(), this.service.listarCandidaturas()]);
      const vagasRaw = await Promise.all(ids.map((id) => this.service.obterVaga(id)));
      const vagas = vagasRaw.filter(Boolean);
      const candIds = new Set(cands.map((c) => c.vagaId));

      if (!vagas.length) {
        return this.block(
          'Vagas salvas',
          'Guarde oportunidades para revisar depois.',
          this.empty('fa-bookmark', 'Nenhuma vaga salva ainda.', '<a href="vagas.html" class="btn btn-primary btn-sm">Ver vagas abertas</a>')
        );
      }
      return this.block(
        'Vagas salvas',
        `${vagas.length} ${vagas.length === 1 ? 'vaga guardada' : 'vagas guardadas'}.`,
        `<div class="flat-list zebra-rows">${vagas
          .map((v) => {
            const fechada = v.status !== 'aberta';
            const ja = candIds.has(v.id);
            const sx = this.service.obterVisualSetor(v.area);
            return `<div class="flat-row">
              <span class="row-icon sx--${sx.key}" title="${this.esc(sx.label)}"><i class="fa-solid ${sx.icon}"></i></span>
              <div class="flat-row-main">
                <strong>${this.esc(v.titulo)}</strong>
                <small>${this.esc(v.empresaNome)} · ${this.esc(v.localidade)} · ${this.esc(v.salario)}</small>
              </div>
              <div class="flat-row-actions">
                ${
                  fechada
                    ? this.statusTag('Encerrada')
                    : ja
                    ? this.statusTag('Enviada', 'Candidatado')
                    : `<a class="btn btn-primary btn-sm" href="vagas.html?vaga=${encodeURIComponent(v.id)}"><i class="fa-solid fa-paper-plane"></i> Ver e candidatar</a>`
                }
                <button type="button" class="btn btn-outline btn-sm" data-action="unfav" data-id="${this.escAttr(v.id)}"><i class="fa-regular fa-bookmark"></i> Remover</button>
              </div>
            </div>`;
          })
          .join('')}</div>`
      );
    }

    /* ==================== EMPRESA ==================== */
    async viewInicioEmpresa() {
      const [emp, vagas, cands] = await Promise.all([
        this.service.obterEmpresaLogada(this.user),
        this.service.listarVagasDaEmpresa(this.user),
        this.service.listarCandidatosDaEmpresa()
      ]);
      const abertas = vagas.filter((v) => v.status === 'aberta').length;
      const pendentes = cands.filter((c) => c.status === 'Enviada').length;
      const avancados = cands.filter((c) => c.status === 'Entrevista' || c.status === 'Aprovado').length;

      const strip = this.kpiStrip([
        { icon: 'fa-briefcase', tone: 'blue', label: 'Vagas abertas', value: abertas, note: `de ${vagas.length} publicadas` },
        { icon: 'fa-users', tone: 'gold', label: 'Candidaturas', value: cands.length, note: 'no total da empresa' },
        { icon: 'fa-inbox', tone: pendentes ? 'amber' : 'slate', label: 'Aguardando triagem', value: pendentes, note: pendentes ? 'novas para revisar' : 'tudo em dia' },
        { icon: 'fa-handshake', tone: 'green', label: 'Entrevista ou aprovados', value: avancados, note: 'em etapa avançada' }
      ]);

      const funil = cands.length
        ? this.block(
            'Funil de seleção',
            'Distribuição das candidaturas por etapa do processo.',
            this.funnelBar(cands),
            '<button type="button" class="btn btn-outline btn-sm" data-goto="candidatos"><i class="fa-solid fa-users"></i> Abrir candidatos</button>'
          )
        : '';

      const blocoVagas = this.block(
        'Suas vagas',
        `Resumo rápido das posições da ${emp.nome}.`,
        vagas.length
          ? `<div class="flat-list zebra-rows">${vagas
              .slice(0, 4)
              .map((v) => {
                const totalC = cands.filter((c) => c.vagaId === v.id).length;
                const aberta = v.status === 'aberta';
                const sx = this.service.obterVisualSetor(v.area);
                return `<div class="flat-row">
                  <span class="row-icon sx--${sx.key}" title="${this.esc(sx.label)}"><i class="fa-solid ${sx.icon}"></i></span>
                  <div class="flat-row-main">
                    <strong>${this.esc(v.titulo)}</strong>
                    <small>${this.esc(v.modalidade)} · <i class="fa-solid fa-users"></i> ${totalC} ${totalC === 1 ? 'candidato' : 'candidatos'}</small>
                  </div>
                  <div class="flat-row-actions">
                    ${this.statusTag(aberta ? 'Aberta' : 'Encerrada')}
                    <button type="button" class="btn btn-outline btn-sm btn-icon" data-action="editar-vaga" data-id="${this.escAttr(v.id)}" title="Editar vaga" aria-label="Editar ${this.escAttr(v.titulo)}"><i class="fa-solid fa-pen"></i></button>
                    ${
                      aberta
                        ? `<button type="button" class="btn btn-danger-soft btn-sm btn-icon" data-action="encerrar" data-id="${this.escAttr(v.id)}" title="Encerrar vaga" aria-label="Encerrar ${this.escAttr(v.titulo)}"><i class="fa-solid fa-xmark"></i></button>`
                        : `<button type="button" class="btn btn-outline btn-sm btn-icon" data-action="reabrir" data-id="${this.escAttr(v.id)}" title="Reabrir vaga" aria-label="Reabrir ${this.escAttr(v.titulo)}"><i class="fa-solid fa-rotate-right"></i></button>`
                    }
                  </div>
                </div>`;
              })
              .join('')}</div>`
          : this.empty('fa-briefcase', 'Nenhuma vaga publicada ainda.', '<button type="button" class="btn btn-primary btn-sm" data-goto="publicar">Publicar primeira vaga</button>'),
        '<button type="button" class="btn btn-outline btn-sm" data-goto="vagas">Ver todas</button>'
      );

      const blocoCands = this.block(
        'Candidaturas recentes',
        'Atualize a etapa do processo seletivo direto por aqui.',
        cands.length
          ? `<div class="flat-list zebra-rows">${cands
              .slice(0, 5)
              .map(
                (c) => `<div class="flat-row">
                  ${this.avatar(c.nome)}
                  <div class="flat-row-main">
                    <strong>${this.esc(c.nome)}</strong>
                    <small>${this.esc(c.vagaTitulo)} · ${this.date(c.enviadoEm)}</small>
                  </div>
                  <div class="flat-row-actions">
                    <span class="status-dot status-dot--${this.slug(c.status || 'Enviada')}" title="${this.esc(c.status || 'Enviada')}"><i class="fa-solid ${this.statusIcon(c.status || 'Enviada')}"></i></span>
                    <select class="inline-select" data-action="status-cand" data-id="${this.escAttr(c.id)}" aria-label="Etapa de ${this.escAttr(c.nome)}">
                      ${STATUS_CAND.map((s) => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                  </div>
                </div>`
              )
              .join('')}</div>`
          : this.empty('fa-users', 'Nenhuma candidatura recebida até o momento.'),
        '<button type="button" class="btn btn-outline btn-sm" data-goto="candidatos">Ver fila completa</button>'
      );

      return `${strip}${funil}<div class="portal-two-col">${blocoVagas}${blocoCands}</div>`;
    }

    async viewVagasEmpresa() {
      const [vagas, cands] = await Promise.all([
        this.service.listarVagasDaEmpresa(),
        this.service.listarCandidatosDaEmpresa()
      ]);
      const abertas = vagas.filter((v) => v.status === 'aberta').length;
      const pendentes = cands.filter((c) => c.status === 'Enviada').length;

      const strip = this.kpiStrip([
        { icon: 'fa-door-open', tone: 'green', label: 'Vagas abertas', value: abertas },
        { icon: 'fa-layer-group', tone: 'blue', label: 'Total publicado', value: vagas.length },
        { icon: 'fa-users', tone: 'gold', label: 'Candidaturas recebidas', value: cands.length },
        { icon: 'fa-inbox', tone: pendentes ? 'amber' : 'slate', label: 'Aguardando triagem', value: pendentes }
      ]);

      if (!vagas.length) {
        return (
          strip +
          this.block(
            'Minhas vagas',
            'Suas posições cadastradas no WorkIN.',
            this.empty(
              'fa-briefcase',
              'Sua empresa ainda não publicou vagas.',
              '<button type="button" class="btn btn-primary btn-sm" data-goto="publicar">Publicar primeira vaga</button>'
            )
          )
        );
      }

      return (
        strip +
        this.block(
          'Minhas vagas',
          'Gerencie anúncios ativos e encerrados sem sair do portal da empresa.',
          `<div class="flat-list zebra-rows zebra-rows--wrap">${vagas
            .map((v) => {
              const cVaga = cands.filter((c) => c.vagaId === v.id);
              const novos = cVaga.filter((c) => c.status === 'Enviada').length;
              const aberta = v.status === 'aberta';
              const isOpen = this.expandedVagaId === v.id;
              const sx = this.service.obterVisualSetor(v.area);
              return `<div class="flat-row-wrap ${aberta ? '' : 'is-closed'}">
                <div class="flat-row">
                  <span class="row-icon sx--${sx.key}" title="${this.esc(sx.label)}"><i class="fa-solid ${sx.icon}"></i></span>
                  <div class="flat-row-main">
                    <strong>${this.esc(v.titulo)}</strong>
                    <small class="meta-icons">
                      <span><i class="fa-solid fa-location-dot"></i>${this.esc(v.localidade)}</span>
                      <span><i class="fa-solid fa-laptop-house"></i>${this.esc(v.modalidade)} · ${this.esc(v.contrato)}</span>
                      <span><i class="fa-solid fa-sack-dollar"></i>${this.esc(v.salario)}</span>
                    </small>
                  </div>
                  <div class="flat-row-actions">
                    ${this.statusTag(aberta ? 'Aberta' : 'Encerrada')}
                    <button type="button" class="btn btn-outline btn-sm" data-action="editar-vaga" data-id="${this.escAttr(v.id)}">
                      <i class="fa-solid fa-pen"></i> Editar
                    </button>
                    <button type="button" class="btn btn-outline btn-sm" data-action="toggle-preview" data-id="${this.escAttr(v.id)}" aria-expanded="${isOpen}">
                      <i class="fa-regular ${isOpen ? 'fa-eye-slash' : 'fa-eye'}"></i> ${isOpen ? 'Ocultar resumo' : 'Ver resumo'}
                    </button>
                    <button type="button" class="btn btn-outline btn-sm" data-action="ver-cands-vaga" data-id="${this.escAttr(v.id)}">
                      <i class="fa-solid fa-users"></i> Candidatos <span class="btn-count">${cVaga.length}</span>${novos ? `<span class="btn-new" title="${novos} novos">${novos} novo${novos > 1 ? 's' : ''}</span>` : ''}
                    </button>
                    ${
                      aberta
                        ? `<button type="button" class="btn btn-sm btn-danger-soft" data-action="encerrar" data-id="${this.escAttr(v.id)}"><i class="fa-solid fa-xmark"></i> Encerrar</button>`
                        : `<button type="button" class="btn btn-sm btn-outline btn-reopen" data-action="reabrir" data-id="${this.escAttr(v.id)}"><i class="fa-solid fa-rotate-right"></i> Reabrir</button>`
                    }
                  </div>
                </div>
                ${
                  isOpen
                    ? `<div class="vaga-inline-preview">
                        <p>${this.esc(v.descricao)}</p>
                        <div class="preview-meta">
                          <span><i class="fa-regular fa-clock"></i> <strong>Horário:</strong> ${this.esc(v.horario)}</span>
                          <span><i class="fa-solid ${sx.icon}"></i> <strong>Área:</strong> ${this.esc(v.area)}</span>
                          <span><i class="fa-regular fa-envelope"></i> <strong>Contato:</strong> ${this.esc(v.contato)}</span>
                        </div>
                      </div>`
                    : ''
                }
              </div>`;
            })
            .join('')}</div>`,
          '<button type="button" class="btn btn-primary btn-sm" data-goto="publicar"><i class="fa-solid fa-plus"></i> Nova vaga</button>'
        )
      );
    }

    buildWhatsAppHref(telefone, vagaTitulo, nome) {
      const digits = String(telefone || '').replace(/\D/g, '');
      if (digits.length < 10) return '';
      const full = digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
      const primeiro = String(nome || '').trim().split(' ')[0] || '';
      const msg = `Olá${primeiro ? `, ${primeiro}` : ''}! Recebemos sua candidatura para a vaga de ${vagaTitulo || 'nossa equipe'} pelo WorkIN e gostaríamos de conversar com você.`;
      return `https://wa.me/${full}?text=${encodeURIComponent(msg)}`;
    }

    async viewCandidatos() {
      const [vagas, todos, destaques] = await Promise.all([
        this.service.listarVagasDaEmpresa(),
        this.service.listarCandidatosDaEmpresa(),
        this.service.listarCandidatosDestaque()
      ]);

      const filtrados = todos.filter((c) => {
        const matchVaga = this.filters.candVaga === 'todas' || c.vagaId === this.filters.candVaga;
        const matchStatus = this.filters.candStatus === 'todos' || c.status === this.filters.candStatus;
        const matchDest = !this.filters.candDestaque || destaques.includes(c.id);
        return matchVaga && matchStatus && matchDest;
      });
      filtrados.sort((a, b) => Number(destaques.includes(b.id)) - Number(destaques.includes(a.id)));

      const toolbar = `
        <div class="toolbar-row">
          <div class="toolbar-field">
            <label for="fCandVaga">Vaga</label>
            <select id="fCandVaga">
              <option value="todas">Todas as vagas (${todos.length})</option>
              ${vagas.map((v) => `<option value="${this.escAttr(v.id)}" ${this.filters.candVaga === v.id ? 'selected' : ''}>${this.esc(v.titulo)}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar-field">
            <label for="fCandStatus">Etapa</label>
            <select id="fCandStatus">
              <option value="todos">Todas as etapas</option>
              ${STATUS_CAND.map((s) => `<option value="${s}" ${this.filters.candStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar-field toolbar-field--toggle">
            <span class="toolbar-label">Destaques</span>
            <button type="button" id="btnFiltroDestaque" class="star-filter ${this.filters.candDestaque ? 'active' : ''}" aria-pressed="${this.filters.candDestaque ? 'true' : 'false'}">
              <i class="fa-${this.filters.candDestaque ? 'solid' : 'regular'} fa-star"></i> Apenas destaques <span class="btn-count">${destaques.filter((id) => todos.some((c) => c.id === id)).length}</span>
            </button>
          </div>
        </div>
      `;

      if (!todos.length) {
        return this.block('Candidatos', 'Pessoas que se inscreveram nas suas vagas.', this.empty('fa-users', 'Nenhuma candidatura recebida ainda.'));
      }

      const lista = filtrados.length
        ? `<div class="cand-list">${filtrados
            .map((c) => {
              const star = destaques.includes(c.id);
              const st = c.status || 'Enviada';
              const waHref = this.buildWhatsAppHref(c.telefone, c.vagaTitulo, c.nome);
              const linkCurriculo = this.chrome.safeExternalUrl(c.linkCurriculo);
              return `<article class="cand-card ${star ? 'is-starred' : ''}">
                ${this.avatar(c.nome, 'lg')}
                <div class="cand-card-main">
                  <div class="cand-card-title">
                    <strong>${this.esc(c.nome)}</strong>
                    ${this.statusTag(st)}
                  </div>
                  <span class="cand-card-vaga"><i class="fa-solid fa-briefcase"></i> ${this.esc(c.vagaTitulo)}</span>
                  <div class="cand-card-contacts">
                    <a href="mailto:${this.escAttr(c.email)}"><i class="fa-regular fa-envelope"></i> ${this.esc(c.email)}</a>
                    ${c.telefone ? `<a href="tel:${this.escAttr(String(c.telefone).replace(/[^\d+]/g, ''))}"><i class="fa-solid fa-phone"></i> ${this.esc(c.telefone)}</a>` : ''}
                    <span><i class="fa-regular fa-calendar"></i> ${this.date(c.enviadoEm)}</span>
                    ${linkCurriculo ? `<a class="cand-link-pill" href="${this.escAttr(linkCurriculo)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Currículo / Portfólio</a>` : ''}
                  </div>
                  ${c.apresentacao ? `<p class="cand-card-note"><i class="fa-regular fa-comment-dots"></i> ${this.esc(c.apresentacao)}</p>` : ''}
                  ${this.etapaProgress(st)}
                </div>
                <div class="cand-card-actions">
                  <button type="button" class="star-btn ${star ? 'active' : ''} ${star && this._popStar === c.id ? 'pop' : ''}" data-action="destaque" data-id="${this.escAttr(c.id)}" aria-pressed="${star}" aria-label="${star ? 'Remover destaque de' : 'Destacar'} ${this.escAttr(c.nome)}" title="${star ? 'Remover destaque' : 'Destacar candidato'}">
                    <i class="fa-${star ? 'solid' : 'regular'} fa-star"></i>
                  </button>
                  <select class="inline-select" data-action="status-cand" data-id="${this.escAttr(c.id)}" aria-label="Etapa de ${this.escAttr(c.nome)}">
                    ${STATUS_CAND.map((s) => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}
                  </select>
                  ${waHref ? `<a class="btn btn-whatsapp btn-sm" href="${this.escAttr(waHref)}" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-whatsapp"></i> WhatsApp</a>` : ''}
                  <a class="btn btn-outline btn-sm" href="mailto:${this.escAttr(c.email)}"><i class="fa-regular fa-envelope"></i> E-mail</a>
                </div>
              </article>`;
            })
            .join('')}</div>`
        : this.empty(
            this.filters.candDestaque ? 'fa-star' : 'fa-filter',
            this.filters.candDestaque
              ? 'Nenhum candidato destacado com esses filtros. Use a estrela para marcar os melhores perfis.'
              : 'Nenhum candidato corresponde aos filtros selecionados.'
          );

      return this.block('Candidatos', `Mostrando ${filtrados.length} de ${todos.length} candidaturas.`, toolbar + lista);
    }

    async viewPublicar() {
      const [setores, vagasEmp, emp] = await Promise.all([
        this.service.listarSetores(),
        this.editingVagaId ? this.service.listarVagasDaEmpresa() : Promise.resolve([]),
        this.service.obterEmpresaLogada(this.user)
      ]);
      const editing = this.editingVagaId ? vagasEmp.find((v) => v.id === this.editingVagaId) || null : null;
      if (this.editingVagaId && !editing) this.editingVagaId = null;

      const opt = (arr, selectedVal) =>
        arr
          .map((o) => `<option value="${this.escAttr(o)}" ${selectedVal && o === selectedVal ? 'selected' : ''}>${this.esc(o)}</option>`)
          .join('');

      const areaNames = setores.map((s) => s.nome);
      if (editing?.area && !areaNames.includes(editing.area)) areaNames.unshift(editing.area);
      const reqText = Array.isArray(editing?.requisitos) ? editing.requisitos.join('\n') : '';
      const benText = Array.isArray(editing?.beneficios) ? editing.beneficios.join('\n') : '';

      const title = editing ? 'Editar vaga' : 'Publicar nova vaga';
      const sub = editing
        ? `Atualize os dados de "${editing.titulo}". As alterações entram no ar assim que você salvar.`
        : 'Informe salário, requisitos e rotina com clareza para receber candidatos aderentes.';
      const headerRight = editing
        ? '<button type="button" class="btn btn-outline btn-sm" id="btnCancelEditVaga"><i class="fa-solid fa-arrow-left"></i> Voltar para minhas vagas</button>'
        : '';
      const logoUrl = this.chrome.safeMediaUrl(emp?.logoUrl);

      return `<div class="publicar-layout">
        ${this.block(
          title,
          sub,
          `<form id="formPublicar" class="painel-form" novalidate>
            <div class="full"><label for="pvTitulo">Título da vaga *</label><input id="pvTitulo" required value="${this.escAttr(editing?.titulo || '')}" placeholder="Ex.: Analista Administrativo"></div>
            <div><label for="pvArea">Área</label><select id="pvArea">${opt(areaNames, editing?.area)}</select></div>
            <div><label for="pvLocal">Cidade</label><input id="pvLocal" value="${this.escAttr(editing?.localidade || this.user.cidade || 'Matão, SP')}"></div>
            <div><label for="pvMod">Modalidade</label><select id="pvMod">${opt(['Presencial', 'Híbrido', 'Remoto'], editing?.modalidade)}</select></div>
            <div><label for="pvContrato">Contrato</label><select id="pvContrato">${opt(['CLT', 'PJ', 'Estágio', 'Temporário'], editing?.contrato)}</select></div>
            <div><label for="pvSalario">Faixa salarial</label><input id="pvSalario" value="${this.escAttr(editing?.salario || '')}" placeholder="Ex.: R$ 2.800 a R$ 3.500"></div>
            <div><label for="pvHorario">Horário</label><input id="pvHorario" value="${this.escAttr(editing?.horario || '')}" placeholder="Ex.: Segunda a sexta, 08h às 17h"></div>
            <div class="full"><label for="pvDesc">Descrição da vaga *</label><textarea id="pvDesc" required placeholder="Explique as responsabilidades do dia a dia">${this.esc(editing?.descricao || '')}</textarea></div>
            <div><label for="pvReq">Requisitos (um por linha)</label><textarea id="pvReq" placeholder="Ensino médio completo&#10;Experiência na função">${this.esc(reqText)}</textarea></div>
            <div><label for="pvBen">Benefícios (um por linha)</label><textarea id="pvBen" placeholder="Vale-refeição&#10;Plano de saúde">${this.esc(benText)}</textarea></div>
            <div class="full"><div id="pvFeedback" class="form-feedback" aria-live="polite"></div></div>
            <div class="full" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
              <button type="submit" class="btn btn-primary"><i class="fa-solid ${editing ? 'fa-floppy-disk' : 'fa-paper-plane'}"></i> ${editing ? 'Salvar alterações' : 'Publicar vaga'}</button>
              ${editing ? '<button type="button" class="btn btn-outline" id="btnCancelEditVagaFoot">Cancelar</button>' : ''}
            </div>
          </form>`,
          headerRight
        )}
        <aside class="publicar-preview" aria-label="Pré-visualização da vaga">
          <div class="publicar-preview-head">
            <span class="live-dot"></span> Pré-visualização ao vivo
            <small>É assim que o candidato verá a vaga</small>
          </div>
          <article id="pvPreview" class="pv-card sx--geral" data-empresa="${this.escAttr(emp?.nome || this.user.nome)}" data-logo="${this.escAttr(logoUrl)}"></article>
        </aside>
      </div>`;
    }

    updatePublicarPreview() {
      const card = document.getElementById('pvPreview');
      if (!card) return;
      const val = (id) => (document.getElementById(id)?.value || '').trim();
      const linhas = (id) => val(id).split('\n').map((l) => l.trim()).filter(Boolean);
      const area = val('pvArea');
      const sx = this.service.obterVisualSetor(area);
      const mod = val('pvMod') || 'Presencial';
      const modClass = mod === 'Remoto' ? 'badge-mod--remoto' : mod === 'Híbrido' ? 'badge-mod--hibrido' : 'badge-mod--presencial';
      const ph = (txt, fallback) => (txt ? this.esc(txt) : `<span class="pv-ph">${fallback}</span>`);
      const lista = (arr, fallback) =>
        arr.length
          ? `<ul class="detail-list">${arr.map((i) => `<li><i class="fa-solid fa-check"></i><span>${this.esc(i)}</span></li>`).join('')}</ul>`
          : `<p class="pv-ph">${fallback}</p>`;
      const logoUrl = this.chrome.safeMediaUrl(card.getAttribute('data-logo'));

      card.className = `pv-card sx--${sx.key}`;
      card.innerHTML = `
        <div class="pv-top">
          <div class="pv-logo"><img src="${this.escAttr(logoUrl)}" alt=""></div>
          <div class="pv-top-main">
            <h3>${ph(val('pvTitulo'), 'Título da vaga')}</h3>
            <span class="pv-company">${this.esc(card.getAttribute('data-empresa'))}</span>
          </div>
        </div>
        <div class="vaga-badges">
          <span class="setor-chip"><i class="fa-solid ${sx.icon}"></i>${this.esc(sx.label)}</span>
          <span class="badge-mod ${modClass}">${this.esc(mod)}</span>
          <span class="badge-contrato">${this.esc(val('pvContrato') || 'CLT')}</span>
        </div>
        <div class="pv-meta">
          <div><span>Salário</span><strong class="sal">${ph(val('pvSalario'), 'A combinar')}</strong></div>
          <div><span>Local</span><strong>${ph(val('pvLocal'), 'Cidade')}</strong></div>
          <div class="pv-meta-wide"><span>Horário</span><strong>${ph(val('pvHorario'), 'Defina o horário')}</strong></div>
        </div>
        <div class="pv-section">
          <h4>Sobre a vaga</h4>
          <p>${ph(val('pvDesc'), 'A descrição aparece aqui enquanto você digita.')}</p>
        </div>
        <div class="pv-two">
          <div class="pv-section"><h4>Requisitos</h4>${lista(linhas('pvReq'), 'Um requisito por linha.')}</div>
          <div class="pv-section"><h4>Benefícios</h4>${lista(linhas('pvBen'), 'Um benefício por linha.')}</div>
        </div>
        <div class="pv-foot">
          <span><i class="fa-regular fa-clock"></i> Publicada hoje</span>
          <span class="btn btn-primary btn-sm" aria-hidden="true"><i class="fa-solid fa-paper-plane"></i> Candidatar-se</span>
        </div>
      `;
    }

    /* ==================== ADMIN ==================== */
    async viewGeral() {
      const [users, vagas, cands] = await Promise.all([
        this.service.listarUsuarios(),
        this.service.listarTodasVagas(),
        this.service.listarTodasCandidaturas()
      ]);
      const porRole = (r) => users.filter((u) => u.role === r).length;
      const bloqueadas = users.filter((u) => u.disabled).length;
      const abertas = vagas.filter((v) => v.status === 'aberta').length;

      const strip = this.kpiStrip([
        { icon: 'fa-user-graduate', tone: 'blue', label: 'Candidatos', value: porRole('candidato') },
        { icon: 'fa-building', tone: 'gold', label: 'Empresas', value: porRole('empresa') },
        { icon: 'fa-briefcase', tone: 'green', label: 'Vagas abertas', value: abertas, note: `de ${vagas.length} cadastradas` },
        { icon: 'fa-paper-plane', tone: 'violet', label: 'Candidaturas', value: cands.length },
        { icon: 'fa-user-lock', tone: bloqueadas ? 'red' : 'slate', label: 'Contas bloqueadas', value: bloqueadas, note: bloqueadas ? 'revise a lista' : 'nenhuma pendência' }
      ]);

      const total = Math.max(1, users.length);
      const dist = [
        { role: 'candidato', label: 'Candidatos', icon: 'fa-user-graduate', tone: 'blue' },
        { role: 'empresa', label: 'Empresas', icon: 'fa-building', tone: 'gold' },
        { role: 'admin', label: 'Administradores', icon: 'fa-user-shield', tone: 'violet' }
      ];
      const blocoUsuarios = this.block(
        'Base de usuários',
        `${users.length} contas registradas por perfil.`,
        `<div class="dist-list">${dist
          .map((d) => {
            const n = porRole(d.role);
            return `<div class="dist-row tone--${d.tone}">
              <span class="dist-label"><i class="fa-solid ${d.icon}"></i> ${d.label}</span>
              <span class="dist-bar"><span style="--w:${Math.round((n / total) * 100)}%"></span></span>
              <strong class="dist-num">${n}</strong>
            </div>`;
          })
          .join('')}</div>`,
        '<button type="button" class="btn btn-outline btn-sm" data-goto="usuarios"><i class="fa-solid fa-users-gear"></i> Gerenciar</button>'
      );

      const blocoFunil = this.block(
        'Etapas das candidaturas',
        'Como as candidaturas da plataforma estão distribuídas.',
        cands.length ? this.funnelBar(cands) : this.empty('fa-inbox', 'Nenhuma candidatura registrada.'),
        '<button type="button" class="btn btn-outline btn-sm" data-goto="moderacao"><i class="fa-solid fa-shield-halved"></i> Moderar vagas</button>'
      );

      return `
        ${strip}
        <div class="portal-two-col">${blocoUsuarios}${blocoFunil}</div>
        ${this.block(
          'Últimas candidaturas na plataforma',
          'Movimentação mais recente entre candidatos e empresas.',
          cands.length
            ? `<div class="flat-list zebra-rows">${cands
                .slice(0, 8)
                .map(
                  (c) => `<div class="flat-row">
                    ${this.avatar(c.nome)}
                    <div class="flat-row-main">
                      <strong>${this.esc(c.nome)}</strong>
                      <small><i class="fa-solid fa-briefcase"></i> ${this.esc(c.vagaTitulo)} · <i class="fa-regular fa-building"></i> ${this.esc(c.empresaNome)} · ${this.date(c.enviadoEm)}</small>
                    </div>
                    ${this.statusTag(c.status || 'Enviada')}
                  </div>`
                )
                .join('')}</div>`
            : this.empty('fa-inbox', 'Nenhuma candidatura registrada.')
        )}
      `;
    }

    buildUsuariosTableHtml(allUsers) {
      const q = this.filters.userBusca.trim().toLowerCase();
      const porBusca = allUsers.filter((u) => !q || u.nome.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
      const users = porBusca.filter((u) => this.filters.userRole === 'todos' || u.role === this.filters.userRole);

      const counts = {
        todos: porBusca.length,
        candidato: porBusca.filter((u) => u.role === 'candidato').length,
        empresa: porBusca.filter((u) => u.role === 'empresa').length,
        admin: porBusca.filter((u) => u.role === 'admin').length
      };

      const roleIcon = { candidato: 'fa-user-graduate', empresa: 'fa-building', admin: 'fa-user-shield' };
      const table = users.length
        ? `<div class="painel-table-wrap"><table class="painel-table painel-table--zebra">
            <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Situação</th><th>Ações</th></tr></thead>
            <tbody>${users
              .map((u) => {
                const eu = u.email.toLowerCase() === this.user.email.toLowerCase();
                return `<tr class="${u.disabled ? 'is-blocked' : ''}">
                  <td data-label="Nome"><div class="table-user-cell">${this.avatar(u.nome)}<strong>${this.esc(u.nome)}</strong></div></td>
                  <td data-label="E-mail"><span class="cell-muted"><i class="fa-regular fa-envelope"></i> ${this.esc(u.email)}</span></td>
                  <td data-label="Perfil">
                    ${
                      eu
                        ? `<span class="role-badge role-badge--admin"><i class="fa-solid fa-user-shield"></i> Administrador</span>`
                        : `<div class="role-select-wrap"><i class="fa-solid ${roleIcon[u.role] || 'fa-user'} role-select-icon role-badge--${u.role}"></i><select class="inline-select inline-select--sm" data-action="role-user" data-id="${this.escAttr(u.email)}" aria-label="Perfil de ${this.escAttr(u.nome)}">
                            <option value="candidato" ${u.role === 'candidato' ? 'selected' : ''}>Candidato</option>
                            <option value="empresa" ${u.role === 'empresa' ? 'selected' : ''}>Empresa</option>
                            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
                          </select></div>`
                    }
                  </td>
                  <td data-label="Situação">${this.statusTag(u.disabled ? 'Bloqueado' : 'Ativo')}</td>
                  <td data-label="Ações">${
                    eu
                      ? '<span class="muted-note"><i class="fa-solid fa-circle-user"></i> Conta atual</span>'
                      : u.disabled
                      ? `<button type="button" class="btn btn-sm btn-outline" data-action="bloqueio" data-id="${this.escAttr(u.email)}"><i class="fa-solid fa-lock-open"></i> Desbloquear</button>`
                      : `<button type="button" class="btn btn-sm btn-danger-soft" data-action="bloqueio" data-id="${this.escAttr(u.email)}"><i class="fa-solid fa-ban"></i> Bloquear</button>`
                  }</td>
                </tr>`;
              })
              .join('')}</tbody></table></div>`
        : this.empty('fa-users', 'Nenhum usuário encontrado com esse filtro.');

      return { table, counts };
    }

    async viewUsuarios() {
      const allUsers = await this.service.listarUsuarios();
      this._cachedAdminUsers = allUsers;
      const { table, counts } = this.buildUsuariosTableHtml(allUsers);

      const roleTabs = [
        { id: 'todos', label: 'Todos', icon: 'fa-users' },
        { id: 'candidato', label: 'Candidatos', icon: 'fa-user-graduate' },
        { id: 'empresa', label: 'Empresas', icon: 'fa-building' },
        { id: 'admin', label: 'Admin', icon: 'fa-user-shield' }
      ];
      const subTabs = `
        <div class="sub-tabs" role="tablist" aria-label="Filtrar usuários por perfil">
          ${roleTabs
            .map((t) => {
              const on = this.filters.userRole === t.id;
              return `<button type="button" class="sub-tab ${on ? 'active' : ''}" role="tab" aria-selected="${on}" data-user-role="${t.id}">
                <i class="fa-solid ${t.icon}"></i> ${t.label} <span class="sub-tab-count" data-role-count="${t.id}">${counts[t.id]}</span>
              </button>`;
            })
            .join('')}
        </div>`;

      const toolbar = `
        <div class="toolbar-row">
          <div class="toolbar-field toolbar-field--grow">
            <label for="fUserBusca">Buscar usuário</label>
            <input id="fUserBusca" type="text" placeholder="Nome ou e-mail..." value="${this.escAttr(this.filters.userBusca)}">
          </div>
        </div>
      `;

      const createForm = this.showNewUserForm
        ? `<form id="formAdminUser" class="painel-form inline-create-form" novalidate>
            <div><label for="auNome">Nome *</label><input id="auNome" required placeholder="Nome completo ou empresa"></div>
            <div><label for="auEmail">E-mail *</label><input id="auEmail" type="email" required placeholder="usuario@workin.com.br"></div>
            <div><label for="auRole">Perfil</label><select id="auRole"><option value="candidato">Candidato</option><option value="empresa">Empresa</option><option value="admin">Administrador</option></select></div>
            <div><label for="auSenha">Senha inicial *</label><input id="auSenha" type="password" required placeholder="Mínimo 6 caracteres"></div>
            <div class="full"><div id="auFeedback" class="form-feedback" aria-live="polite"></div></div>
            <div class="full" style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary btn-sm"><i class="fa-solid fa-user-plus"></i> Criar conta</button>
              <button type="button" class="btn btn-outline btn-sm" id="btnCancelAdminUser">Cancelar</button>
            </div>
          </form>`
        : '';

      return this.block(
        'Usuários',
        `${allUsers.length} contas registradas no sistema.`,
        `${createForm}${subTabs}${toolbar}<div id="adminUsersResults">${table}</div>`,
        `<button type="button" class="btn btn-primary btn-sm" id="btnToggleNewUser"><i class="fa-solid fa-user-plus"></i> ${this.showNewUserForm ? 'Fechar formulário' : 'Novo usuário'}</button>`
      );
    }

    updateUsuariosResultsOnly() {
      const box = document.getElementById('adminUsersResults');
      if (!box) return;
      const { table, counts } = this.buildUsuariosTableHtml(this._cachedAdminUsers || []);
      box.innerHTML = table;
      Object.entries(counts).forEach(([role, n]) => {
        const badge = document.querySelector(`[data-role-count="${role}"]`);
        if (badge) badge.textContent = String(n);
      });
      this.bindActionControls(box);
    }

    buildModeracaoListHtml(todas) {
      const q = this.filters.vagaBusca.trim().toLowerCase();
      const vagas = todas.filter((v) => {
        const matchSt = this.filters.vagaStatus === 'todas' || v.status === this.filters.vagaStatus;
        const matchQ = !q || v.titulo.toLowerCase().includes(q) || v.empresaNome.toLowerCase().includes(q);
        return matchSt && matchQ;
      });

      const html = vagas.length
        ? `<div class="flat-list zebra-rows">${vagas
            .map((v) => {
              const st = v.status;
              const sx = this.service.obterVisualSetor(v.area);
              return `<div class="flat-row mod-row sx--${sx.key} ${st !== 'aberta' ? 'is-closed' : ''}">
                <span class="row-icon sx--${sx.key}" title="${this.esc(sx.label)}"><i class="fa-solid ${sx.icon}"></i></span>
                <div class="flat-row-main">
                  <strong>${this.esc(v.titulo)}</strong>
                  <small class="meta-icons">
                    <span><i class="fa-regular fa-building"></i>${this.esc(v.empresaNome)}</span>
                    <span><i class="fa-solid fa-location-dot"></i>${this.esc(v.localidade)}</span>
                    <span><i class="fa-solid fa-sack-dollar"></i>${this.esc(v.salario)}</span>
                  </small>
                </div>
                <div class="flat-row-actions">
                  <span class="setor-chip setor-chip--sm sx--${sx.key}"><i class="fa-solid ${sx.icon}"></i>${this.esc(sx.label)}</span>
                  ${this.statusTag(st === 'aberta' ? 'Aberta' : st === 'encerrada' ? 'Encerrada' : 'Removida')}
                  ${
                    st === 'aberta'
                      ? `<button type="button" class="btn btn-outline btn-sm" data-action="encerrar" data-id="${this.escAttr(v.id)}"><i class="fa-solid fa-circle-stop"></i> Encerrar</button>`
                      : ''
                  }
                  ${
                    st === 'removida' || st === 'encerrada'
                      ? `<button type="button" class="btn btn-outline btn-sm btn-reopen" data-action="reabrir" data-id="${this.escAttr(v.id)}"><i class="fa-solid fa-rotate-right"></i> Reabrir</button>`
                      : ''
                  }
                  ${
                    st !== 'removida'
                      ? `<button type="button" class="btn btn-danger-soft btn-sm" data-action="remover" data-id="${this.escAttr(v.id)}"><i class="fa-solid fa-trash-can"></i> Remover</button>`
                      : ''
                  }
                </div>
              </div>`;
            })
            .join('')}</div>`
        : this.empty('fa-briefcase', 'Nenhuma vaga encontrada com esse filtro.');

      return { html, shown: vagas.length, total: todas.length };
    }

    async viewModeracao() {
      const todas = await this.service.listarTodasVagas();
      this._cachedAdminVagas = todas;
      const { html, shown, total } = this.buildModeracaoListHtml(todas);
      const conta = (st) => todas.filter((v) => v.status === st).length;

      const strip = this.kpiStrip([
        { icon: 'fa-door-open', tone: 'green', label: 'Abertas', value: conta('aberta') },
        { icon: 'fa-box-archive', tone: 'slate', label: 'Encerradas', value: conta('encerrada') },
        { icon: 'fa-trash-can', tone: 'red', label: 'Removidas', value: conta('removida') }
      ]);

      const toolbar = `
        <div class="toolbar-row">
          <div class="toolbar-field toolbar-field--grow">
            <label for="fVagaBusca">Buscar vaga ou empresa</label>
            <input id="fVagaBusca" type="text" placeholder="Cargo ou empresa..." value="${this.escAttr(this.filters.vagaBusca)}">
          </div>
          <div class="toolbar-field">
            <label for="fVagaStatus">Status</label>
            <select id="fVagaStatus">
              <option value="todas" ${this.filters.vagaStatus === 'todas' ? 'selected' : ''}>Todas (${todas.length})</option>
              <option value="aberta" ${this.filters.vagaStatus === 'aberta' ? 'selected' : ''}>Abertas</option>
              <option value="encerrada" ${this.filters.vagaStatus === 'encerrada' ? 'selected' : ''}>Encerradas</option>
              <option value="removida" ${this.filters.vagaStatus === 'removida' ? 'selected' : ''}>Removidas</option>
            </select>
          </div>
        </div>
      `;

      return strip + this.block('Moderação de vagas', `Mostrando ${shown} de ${total} vagas.`, `${toolbar}<div id="adminModResults">${html}</div>`, '', 'modCountSub');
    }

    updateModeracaoResultsOnly() {
      const box = document.getElementById('adminModResults');
      if (!box) return;
      const { html, shown, total } = this.buildModeracaoListHtml(this._cachedAdminVagas || []);
      box.innerHTML = html;
      const subEl = document.getElementById('modCountSub');
      if (subEl) subEl.textContent = `Mostrando ${shown} de ${total} vagas.`;
      this.bindActionControls(box);
    }

    async viewEmpresasAdmin() {
      const empresas = await this.service.listarEmpresasComResumo();
      const maxAbertas = Math.max(1, ...empresas.map((e) => e.vagasAbertas));
      const soma = (k) => empresas.reduce((acc, e) => acc + (Number(e[k]) || 0), 0);

      const strip = this.kpiStrip([
        { icon: 'fa-building', tone: 'blue', label: 'Empresas parceiras', value: empresas.length },
        { icon: 'fa-door-open', tone: 'green', label: 'Vagas abertas', value: soma('vagasAbertas') },
        { icon: 'fa-layer-group', tone: 'gold', label: 'Vagas publicadas', value: soma('totalVagas') },
        { icon: 'fa-paper-plane', tone: 'violet', label: 'Candidaturas recebidas', value: soma('totalCandidatos') }
      ]);

      return (
        strip +
        this.block(
          'Empresas cadastradas',
          'Resumo das empresas parceiras e volume de vagas ativas.',
          `<div class="painel-table-wrap"><table class="painel-table painel-table--zebra">
            <thead><tr><th>Empresa</th><th>Setor</th><th class="num-cell">Vagas abertas</th><th class="num-cell">Total vagas</th><th class="num-cell">Candidaturas</th></tr></thead>
            <tbody>${empresas
              .map((e) => {
                const sx = this.service.obterVisualSetor(e.setor);
                const logoUrl = this.chrome.safeMediaUrl(e.logoUrl);
                return `<tr class="sx--${sx.key}">
                  <td data-label="Empresa">
                    <div class="table-company-cell">
                      <img src="${this.escAttr(logoUrl)}" alt="${this.escAttr(e.nome)}">
                      <div>
                        <strong>${this.esc(e.nome)} ${e.verificada ? '<i class="fa-solid fa-circle-check verified-ico" title="Empresa verificada"></i>' : ''}</strong>
                        <small><i class="fa-solid fa-location-dot"></i> ${this.esc(e.cidade || '')}</small>
                      </div>
                    </div>
                  </td>
                  <td data-label="Setor"><span class="setor-chip"><i class="fa-solid ${sx.icon}"></i>${this.esc(sx.label)}</span></td>
                  <td data-label="Vagas abertas" class="num-cell">
                    <div class="num-bar"><strong class="num-big">${e.vagasAbertas}</strong><span class="num-bar-track"><span style="--w:${Math.round((e.vagasAbertas / maxAbertas) * 100)}%"></span></span></div>
                  </td>
                  <td data-label="Total vagas" class="num-cell"><strong class="num-mid">${e.totalVagas}</strong></td>
                  <td data-label="Candidaturas" class="num-cell"><span class="num-pill"><i class="fa-solid fa-users"></i> ${e.totalCandidatos}</span></td>
                </tr>`;
              })
              .join('')}</tbody></table></div>`
        )
      );
    }

    /* ==================== CONTA (CANDIDATO E EMPRESA) ==================== */
    viewConta() {
      const u = this.user;
      const isEmp = u.role === 'empresa';
      const isCand = u.role === 'candidato';
      const roleLabel = { candidato: 'Candidato', empresa: 'Empresa', admin: 'Administrador' }[u.role] || 'Usuário';
      const roleIco = { candidato: 'fa-user-graduate', empresa: 'fa-building', admin: 'fa-user-shield' }[u.role] || 'fa-user';
      const generos = global.WorkIN.DTOs?.UpdateProfileDTO?.GENEROS || ['Masculino', 'Feminino', 'Outro', 'Prefiro não informar'];
      const hoje = new Date().toISOString().slice(0, 10);
      const foto = this.chrome.safeAvatarUrl(u.fotoUrl);
      const preenchidos = [u.nome, u.telefone, u.cidade, foto, ...(isCand ? [u.genero, u.dataNascimento] : [])];
      const pct = Math.round((preenchidos.filter(Boolean).length / preenchidos.length) * 100);

      return `
        <section class="profile-hero">
          <div class="profile-avatar-wrap">
            <div id="pfAvatar" class="profile-avatar ${foto ? 'has-photo' : ''}">
              ${foto ? `<img src="${this.escAttr(foto)}" alt="Foto de perfil de ${this.escAttr(u.nome)}">` : `<span>${this.esc(this.initials(u.nome))}</span>`}
            </div>
            <label class="profile-avatar-btn" for="pfFoto" title="${isEmp ? 'Enviar logo ou foto' : 'Enviar foto de perfil'}">
              <i class="fa-solid fa-camera"></i><span class="sr-only">Enviar foto</span>
            </label>
            <input id="pfFoto" type="file" accept="image/png,image/jpeg,image/webp" class="sr-only">
          </div>
          <div class="profile-hero-main">
            <h2>${this.esc(String(u.nome || '').replace(/\(.*?\)/g, '').trim())}</h2>
            <div class="profile-hero-meta">
              <span class="role-badge role-badge--${u.role}"><i class="fa-solid ${roleIco}"></i> ${roleLabel}</span>
              <span><i class="fa-regular fa-envelope"></i> ${this.esc(u.email)}</span>
              ${u.cidade ? `<span><i class="fa-solid fa-location-dot"></i> ${this.esc(u.cidade)}</span>` : ''}
              <span class="sec-badge ${u.twoFactorEnabled ? 'on' : ''}"><i class="fa-solid ${u.twoFactorEnabled ? 'fa-shield-halved' : 'fa-shield'}"></i> 2FA ${u.twoFactorEnabled ? 'ativo' : 'desativado'}</span>
            </div>
            <div class="profile-actions">
              <label for="pfFoto" class="btn btn-outline btn-sm"><i class="fa-solid fa-upload"></i> ${foto ? 'Trocar foto' : isEmp ? 'Enviar logo' : 'Enviar foto'}</label>
              ${foto ? '<button type="button" class="btn btn-outline btn-sm" id="btnRemoverFoto"><i class="fa-regular fa-trash-can"></i> Remover</button>' : ''}
              <span class="profile-hint">JPG, PNG ou WEBP. A foto é recortada em formato quadrado.</span>
            </div>
          </div>
          <div class="profile-complete" style="--p:${pct}">
            <div class="profile-ring"><strong>${pct}%</strong></div>
            <span>Perfil completo</span>
          </div>
        </section>

        <form id="formPerfil" class="profile-form" novalidate>
          <section class="surface-block profile-section">
            <div class="profile-section-head">
              <span class="section-ico tone--blue"><i class="fa-solid fa-id-card"></i></span>
              <div><h3>${isEmp ? 'Identificação da empresa' : 'Informações pessoais'}</h3><p>${isEmp ? 'Como sua empresa aparece para os candidatos.' : 'Usadas para preencher suas candidaturas automaticamente.'}</p></div>
            </div>
            <div class="painel-form">
              <div class="full"><label for="pfNome">${isEmp ? 'Nome da empresa / RH' : 'Nome completo'}</label><input id="pfNome" value="${this.escAttr(u.nome)}" required autocomplete="name"></div>
              ${
                isCand
                  ? `<div>
                      <label for="pfGenero">Gênero</label>
                      <select id="pfGenero">
                        <option value="" ${!u.genero ? 'selected' : ''}>Selecione</option>
                        ${generos.map((g) => `<option value="${this.escAttr(g)}" ${u.genero === g ? 'selected' : ''}>${this.esc(g)}</option>`).join('')}
                      </select>
                    </div>
                    <div><label for="pfNasc">Data de nascimento</label><input id="pfNasc" type="date" max="${hoje}" value="${this.escAttr(u.dataNascimento || '')}" autocomplete="bday"></div>`
                  : ''
              }
            </div>
          </section>

          <section class="surface-block profile-section">
            <div class="profile-section-head">
              <span class="section-ico tone--gold"><i class="fa-solid fa-address-book"></i></span>
              <div><h3>Contato</h3><p>Como as ${isEmp ? 'pessoas candidatas' : 'empresas'} falam com você.</p></div>
            </div>
            <div class="painel-form">
              <div><label for="pfEmail">E-mail (login)</label><input id="pfEmail" value="${this.escAttr(u.email)}" disabled></div>
              <div><label for="pfTel">Telefone</label><input id="pfTel" value="${this.escAttr(u.telefone || '')}" placeholder="(16) 99999-9999" autocomplete="tel"></div>
              <div><label for="pfCidade">Cidade</label><input id="pfCidade" value="${this.escAttr(u.cidade || 'Matão, SP')}" autocomplete="address-level2"></div>
            </div>
          </section>

          <section class="surface-block profile-section">
            <div class="profile-section-head">
              <span class="section-ico tone--green"><i class="fa-solid fa-shield-halved"></i></span>
              <div><h3>Segurança</h3><p>Proteja o acesso à sua conta.</p></div>
            </div>
            ${
              isCand
                ? `<label class="toggle-2fa-box toggle-switch"><input id="pf2FA" type="checkbox" ${u.twoFactorEnabled ? 'checked' : ''}><span class="switch-ui" aria-hidden="true"></span><span><strong>Verificação em 2 etapas (2FA)</strong><small>Exigir código de 6 dígitos ao entrar</small></span></label>`
                : `<div class="sec-locked"><i class="fa-solid fa-lock"></i><div><strong>Verificação em 2 etapas obrigatória</strong><small>Contas de empresa sempre entram com código de 6 dígitos.</small></div></div>`
            }
          </section>

          <div class="profile-save-bar">
            <div id="pfFeedback" class="form-feedback" aria-live="polite"></div>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> Salvar alterações</button>
          </div>
        </form>
      `;
    }

    processarFoto(file) {
      return new Promise((resolve, reject) => {
        if (!file) return reject(new Error('Nenhum arquivo selecionado.'));
        if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return reject(new Error('Use uma imagem JPG, PNG ou WEBP.'));
        if (file.size > 8 * 1024 * 1024) return reject(new Error('A imagem deve ter no máximo 8 MB.'));
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
          img.onload = () => {
            const size = 320;
            const side = Math.min(img.width, img.height);
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
            resolve(canvas.toDataURL('image/jpeg', 0.86));
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    /* ==================== COMPONENTES VISUAIS REUTILIZAVEIS ==================== */
    kpiStrip(items) {
      return `<div class="kpi-strip kpi-strip--icons">${items
        .map(
          (k) => `<div class="kpi-cell tone--${k.tone || 'blue'}">
            <span class="kpi-icon"><i class="fa-solid ${k.icon}"></i></span>
            <div class="kpi-body">
              <span class="kpi-label">${this.esc(k.label)}</span>
              <strong class="kpi-value">${this.esc(k.value)}</strong>
              ${k.note ? `<span class="kpi-note">${this.esc(k.note)}</span>` : ''}
            </div>
          </div>`
        )
        .join('')}</div>`;
    }

    initials(nome) {
      const partes = String(nome || '')
        .replace(/\(.*?\)/g, '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (!partes.length) return '?';
      const ini = partes.length === 1 ? partes[0].slice(0, 2) : partes[0][0] + partes[partes.length - 1][0];
      return ini.toUpperCase();
    }

    avatar(nome, size = '') {
      const str = String(nome || '');
      let h = 0;
      for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
      const tones = ['blue', 'gold', 'green', 'violet', 'teal', 'rose'];
      return `<span class="avatar avatar--${tones[h % tones.length]} ${size ? `avatar--${size}` : ''}" aria-hidden="true">${this.esc(this.initials(nome))}</span>`;
    }

    statusIcon(status) {
      return (
        {
          Enviada: 'fa-paper-plane',
          'Em análise': 'fa-magnifying-glass',
          Entrevista: 'fa-comments',
          Aprovado: 'fa-circle-check',
          Recusado: 'fa-circle-xmark',
          Aberta: 'fa-door-open',
          Encerrada: 'fa-box-archive',
          Removida: 'fa-trash-can',
          Ativo: 'fa-circle-check',
          Bloqueado: 'fa-lock'
        }[status] || 'fa-circle-info'
      );
    }

    etapaProgress(status) {
      const etapas = ['Enviada', 'Em análise', 'Entrevista', 'Aprovado'];
      const recusado = status === 'Recusado';
      const idx = recusado ? 1 : Math.max(0, etapas.indexOf(status));
      return `<div class="etapa-progress etapa--${this.slug(status)} ${recusado ? 'is-refused' : ''}" role="img" aria-label="Etapa: ${this.escAttr(status)}">
        ${etapas.map((e, i) => `<span class="etapa-seg ${i <= idx ? 'done' : ''} ${i === idx ? 'current' : ''}" title="${e}"></span>`).join('')}
        <span class="etapa-text">${recusado ? 'Processo encerrado' : `Etapa ${idx + 1} de ${etapas.length}`}</span>
      </div>`;
    }

    statusLegend() {
      return `<div class="status-legend" aria-hidden="true">${STATUS_CAND.map((s) => this.statusTag(s)).join('')}</div>`;
    }

    funnelBar(cands) {
      const total = Math.max(1, cands.length);
      const rows = STATUS_CAND.map((s) => ({ s, n: cands.filter((c) => (c.status || 'Enviada') === s).length }));
      return `<div class="funnel">
        <div class="funnel-bar">${rows
          .filter((r) => r.n)
          .map((r) => `<span class="funnel-seg status-fill--${this.slug(r.s)}" style="--w:${(r.n / total) * 100}%" title="${r.s}: ${r.n}"></span>`)
          .join('')}</div>
        <div class="funnel-legend">${rows
          .map(
            (r) => `<div class="funnel-item">
              <span class="status-dot status-dot--${this.slug(r.s)}"><i class="fa-solid ${this.statusIcon(r.s)}"></i></span>
              <div><strong>${r.n}</strong><span>${r.s}</span></div>
            </div>`
          )
          .join('')}</div>
      </div>`;
    }

    refreshProfileHero() {
      this.user = this.service.obterUsuarioLogado();
      const atual = document.querySelector('.profile-hero');
      if (!atual) return;
      const tmp = document.createElement('div');
      tmp.innerHTML = this.viewConta();
      const novo = tmp.querySelector('.profile-hero');
      if (novo) {
        atual.replaceWith(novo);
        novo.querySelector('.profile-avatar')?.classList.add('is-updated');
      }
      this.bindFoto();
      global.WorkIN.navSession?.render();
    }

    bindFoto() {
      document.getElementById('pfFoto')?.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const dataUrl = await this.processarFoto(file);
          const av = document.getElementById('pfAvatar');
          if (av) {
            av.classList.add('has-photo');
            av.innerHTML = `<img src="${this.escAttr(dataUrl)}" alt="Nova foto de perfil">`;
          }
          await this.service.atualizarFotoPerfil(dataUrl);
          this.chrome.showToast('Foto de perfil atualizada.');
          this.refreshProfileHero();
        } catch (err) {
          this.chrome.showToast(err.message);
        } finally {
          e.target.value = '';
        }
      });
      document.getElementById('btnRemoverFoto')?.addEventListener('click', async () => {
        try {
          await this.service.atualizarFotoPerfil('');
          this.chrome.showToast('Foto removida.');
          this.refreshProfileHero();
        } catch (err) {
          this.chrome.showToast(err.message);
        }
      });
    }

    /* ==================== EVENTOS ==================== */
    bindActionControls(scope) {
      if (!scope) return;

      scope.querySelectorAll('button[data-action]').forEach((b) =>
        b.addEventListener('click', async () => {
          const id = b.getAttribute('data-id');
          const act = b.getAttribute('data-action');
          if (act === 'editar-vaga') {
            this.editingVagaId = id;
            this.tab = 'publicar';
            history.replaceState(null, '', '#publicar');
            global.WorkIN.navSession?.render();
            await this.render();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
          }
          if (act === 'toggle-preview') {
            this.expandedVagaId = this.expandedVagaId === id ? null : id;
            await this.render();
            return;
          }
          if (act === 'ver-cands-vaga') {
            this.filters.candVaga = id;
            this.tab = 'candidatos';
            history.replaceState(null, '', '#candidatos');
            global.WorkIN.navSession?.render();
            await this.render();
            return;
          }
          await this.safe(async () => {
            if (act === 'unfav') {
              await this.service.alternarFavorito(id);
              return 'Vaga removida das salvas.';
            }
            if (act === 'encerrar') {
              await this.service.alterarStatusVaga(id, 'encerrada');
              return 'Vaga encerrada. Ela saiu da busca pública.';
            }
            if (act === 'reabrir') {
              await this.service.alterarStatusVaga(id, 'aberta');
              return 'Vaga reaberta com sucesso.';
            }
            if (act === 'remover') {
              const ok = await this.chrome.confirmModal({
                title: 'Remover vaga',
                message: 'Esta vaga será removida da listagem pública e marcada como removida. Deseja continuar?',
                confirmLabel: 'Sim, remover',
                cancelLabel: 'Cancelar',
                danger: true
              });
              if (!ok) return null;
              await this.service.alterarStatusVaga(id, 'removida');
              return 'Vaga removida da listagem.';
            }
            if (act === 'bloqueio') {
              const u = await this.service.alternarBloqueioUsuario(id);
              return u.disabled ? 'Conta bloqueada.' : 'Conta desbloqueada.';
            }
            if (act === 'destaque') {
              this._popStar = id;
              const lista = await this.service.alternarDestaqueCandidato(id);
              return lista.includes(id) ? 'Candidato destacado.' : 'Destaque removido.';
            }
            return null;
          });
        })
      );

      scope.querySelectorAll('select[data-action="status-cand"]').forEach((sel) =>
        sel.addEventListener('change', () =>
          this.safe(async () => {
            await this.service.avaliarCandidatura(sel.getAttribute('data-id'), sel.value);
            return `Etapa atualizada para ${sel.value}.`;
          })
        )
      );

      scope.querySelectorAll('select[data-action="role-user"]').forEach((sel) =>
        sel.addEventListener('change', () =>
          this.safe(async () => {
            await this.service.alterarPerfilUsuario(sel.getAttribute('data-id'), sel.value);
            return 'Perfil do usuário atualizado.';
          })
        )
      );
    }

    bindContent() {
      const root = document.getElementById('painelContent');
      if (!root) return;

      root.querySelectorAll('[data-goto]').forEach((b) =>
        b.addEventListener('click', async () => {
          const dest = b.getAttribute('data-goto');
          if (dest === 'publicar') this.editingVagaId = null;
          this.tab = dest;
          history.replaceState(null, '', `#${this.tab}`);
          global.WorkIN.navSession?.render();
          await this.render();
        })
      );

      this.bindActionControls(root);

      document.getElementById('fCandVaga')?.addEventListener('change', (e) => {
        this.filters.candVaga = e.target.value;
        this.render();
      });
      document.getElementById('fCandStatus')?.addEventListener('change', (e) => {
        this.filters.candStatus = e.target.value;
        this.render();
      });

      // Busca Admin sem destruir o input (preserva foco e posicao do cursor)
      document.getElementById('fUserBusca')?.addEventListener('input', (e) => {
        this.filters.userBusca = e.target.value;
        this.updateUsuariosResultsOnly();
      });
      root.querySelectorAll('[data-user-role]').forEach((b) =>
        b.addEventListener('click', () => {
          this.filters.userRole = b.getAttribute('data-user-role');
          root.querySelectorAll('[data-user-role]').forEach((t) => {
            const on = t.getAttribute('data-user-role') === this.filters.userRole;
            t.classList.toggle('active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          this.updateUsuariosResultsOnly();
        })
      );
      document.getElementById('btnFiltroDestaque')?.addEventListener('click', () => {
        this.filters.candDestaque = !this.filters.candDestaque;
        this.render();
      });

      const formPub = document.getElementById('formPublicar');
      if (formPub) {
        formPub.addEventListener('input', () => this.updatePublicarPreview());
        formPub.addEventListener('change', () => this.updatePublicarPreview());
        this.updatePublicarPreview();
      }

      this.bindFoto();

      document.getElementById('fVagaBusca')?.addEventListener('input', (e) => {
        this.filters.vagaBusca = e.target.value;
        this.updateModeracaoResultsOnly();
      });
      document.getElementById('fVagaStatus')?.addEventListener('change', (e) => {
        this.filters.vagaStatus = e.target.value;
        this.updateModeracaoResultsOnly();
      });

      document.getElementById('btnToggleNewUser')?.addEventListener('click', () => {
        this.showNewUserForm = !this.showNewUserForm;
        this.render();
      });
      document.getElementById('btnCancelAdminUser')?.addEventListener('click', () => {
        this.showNewUserForm = false;
        this.render();
      });

      document.getElementById('formAdminUser')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fb = document.getElementById('auFeedback');
        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        this.chrome.setButtonLoading(submitBtn, true, 'Criando...');
        try {
          await this.service.criarUsuarioAdmin({
            nome: document.getElementById('auNome')?.value,
            email: document.getElementById('auEmail')?.value,
            role: document.getElementById('auRole')?.value,
            password: document.getElementById('auSenha')?.value
          });
          this.showNewUserForm = false;
          this.chrome.showToast('Usuário criado com sucesso.');
          await this.render();
        } catch (err) {
          this.chrome.setButtonLoading(submitBtn, false);
          if (fb) {
            fb.className = 'form-feedback error';
            fb.textContent = err.message;
          }
        }
      });

      const cancelEdit = async () => {
        this.editingVagaId = null;
        this.tab = 'vagas';
        history.replaceState(null, '', '#vagas');
        global.WorkIN.navSession?.render();
        await this.render();
      };
      document.getElementById('btnCancelEditVaga')?.addEventListener('click', cancelEdit);
      document.getElementById('btnCancelEditVagaFoot')?.addEventListener('click', cancelEdit);

      document.getElementById('formPublicar')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const val = (id) => document.getElementById(id)?.value;
        const fb = document.getElementById('pvFeedback');
        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        const payload = {
          titulo: val('pvTitulo'),
          area: val('pvArea'),
          localidade: val('pvLocal'),
          modalidade: val('pvMod'),
          contrato: val('pvContrato'),
          salario: val('pvSalario'),
          horario: val('pvHorario'),
          descricao: val('pvDesc'),
          requisitos: val('pvReq'),
          beneficios: val('pvBen')
        };
        this.chrome.setButtonLoading(submitBtn, true, this.editingVagaId ? 'Salvando...' : 'Publicando...');
        try {
          if (this.editingVagaId) {
            await this.service.editarVaga(this.editingVagaId, payload);
            this.editingVagaId = null;
            this.chrome.showToast('Vaga atualizada com sucesso.');
          } else {
            await this.service.publicarVaga(payload);
            this.chrome.showToast('Vaga publicada. Ela já aparece para candidatos.');
          }
          this.tab = 'vagas';
          history.replaceState(null, '', '#vagas');
          global.WorkIN.navSession?.render();
          await this.render();
        } catch (err) {
          this.chrome.setButtonLoading(submitBtn, false);
          if (fb) {
            fb.className = 'form-feedback error';
            fb.textContent = err.message;
          }
        }
      });

      document.getElementById('formPerfil')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fb = document.getElementById('pfFeedback');
        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        this.chrome.setButtonLoading(submitBtn, true, 'Salvando...');
        try {
          const twoFAEl = document.getElementById('pf2FA');
          await this.service.atualizarMeusDados({
            nome: document.getElementById('pfNome')?.value,
            telefone: document.getElementById('pfTel')?.value,
            cidade: document.getElementById('pfCidade')?.value,
            genero: document.getElementById('pfGenero')?.value || '',
            dataNascimento: document.getElementById('pfNasc')?.value || '',
            ...(twoFAEl ? { twoFactorEnabled: twoFAEl.checked } : {})
          });
          this.user = this.service.obterUsuarioLogado();
          this.renderHeader();
          this.refreshProfileHero();
          global.WorkIN.navSession?.render();
          if (fb) {
            fb.className = 'form-feedback success';
            fb.textContent = 'Dados atualizados com sucesso.';
          }
          this.chrome.showToast('Perfil atualizado.');
        } catch (err) {
          if (fb) {
            fb.className = 'form-feedback error';
            fb.textContent = err.message;
          }
        } finally {
          this.chrome.setButtonLoading(submitBtn, false);
        }
      });
    }

    async safe(fn) {
      try {
        const msg = await fn();
        if (msg) this.chrome.showToast(msg);
        if (msg !== null) await this.render();
      } catch (err) {
        this.chrome.showToast(err.message);
      }
    }

    block(title, subtitle, body, headerAction = '', subtitleId = '') {
      return `
        <section class="surface-block">
          <div class="surface-block-head">
            <div>
              <h2>${this.esc(title)}</h2>
              ${subtitle ? `<p${subtitleId ? ` id="${this.escAttr(subtitleId)}"` : ''}>${this.esc(subtitle)}</p>` : ''}
            </div>
            ${headerAction}
          </div>
          ${body}
        </section>
      `;
    }

    empty(icon, text, action = '') {
      return `<div class="painel-empty"><i class="fa-solid ${icon}"></i><p>${this.esc(text)}</p>${action}</div>`;
    }

    statusTag(status, label) {
      const slug = this.slug(status);
      return `<span class="status-tag status-tag--${slug}"><i class="fa-solid ${this.statusIcon(status)}"></i>${this.esc(label || status)}</span>`;
    }

    slug(s) {
      return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-');
    }

    date(iso) {
      return iso ? new Date(iso).toLocaleDateString('pt-BR') : 'Hoje';
    }

    esc(str) {
      return this.chrome.esc(str);
    }

    escAttr(str) {
      return this.chrome.escAttr(str);
    }
  }

  const controller = new PainelController();
  global.WorkIN.painelController = controller;
  document.addEventListener('DOMContentLoaded', () => controller.init());
  global.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith('workin_') && controller.user) controller.render();
  });
})(window);
