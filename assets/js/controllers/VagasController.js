/**
 * WorkIN - VagasController (Master-Detail Desktop + Navegacao Lista/Detalhe Mobile)
 * Totalmente assincrono (async/await) e seguro contra XSS via AppChrome.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  class VagasController {
    constructor(service = global.WorkIN.service, chrome = global.WorkIN.chrome) {
      this.service = service;
      this.chrome = chrome;
      this.filter = {
        termo: '',
        area: 'Todas',
        modalidade: 'Todas',
        contrato: 'Todos',
        ordenacao: 'recentes',
        apenasSalvas: false
      };
      this.selectedVagaId = null;
      this.filteredVagas = [];
      this.mobileDetailOpen = false;
      this._renderSeq = 0;
    }

    async init() {
      const acesso = this.service.verificarAcessoPagina('vagas');
      if (!acesso.allowed && acesso.redirectTo) {
        location.replace(acesso.redirectTo);
        return;
      }
      this.chrome.bindChrome();
      this.readUrlQuery();
      this.bindEvents();
      await this.refresh();
    }

    readUrlQuery() {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q');
      const setor = params.get('setor');
      const modalidade = params.get('modalidade');
      const contrato = params.get('contrato');
      const vagaId = params.get('vaga');

      if (q) {
        this.filter.termo = q;
        const input = document.getElementById('filtroBusca');
        if (input) input.value = q;
      }

      if (modalidade) {
        this.filter.modalidade = modalidade;
        const selMod = document.getElementById('filtroModalidade');
        if (selMod) selMod.value = modalidade;
      }

      if (contrato) {
        this.filter.contrato = contrato;
        const selCont = document.getElementById('filtroContrato');
        if (selCont) selCont.value = contrato;
      }

      if (setor) {
        const clean = setor.replace(/^[^\p{L}\p{N}]+/u, '').trim();
        const areaSelect = document.getElementById('filtroArea');
        if (areaSelect) {
          const match = Array.from(areaSelect.options).find(
            (opt) =>
              opt.value !== 'Todas' &&
              (clean.toLowerCase().includes(opt.value.toLowerCase()) ||
                opt.value.toLowerCase().includes(clean.toLowerCase()))
          );
          if (match) {
            areaSelect.value = match.value;
            this.filter.area = match.value;
          } else {
            this.filter.termo = clean;
            const input = document.getElementById('filtroBusca');
            if (input) input.value = clean;
          }
        }
      }

      if (vagaId) {
        this.selectedVagaId = vagaId;
        if (window.innerWidth <= 860) this.mobileDetailOpen = true;
      }
    }

    async refresh() {
      const [vagas, favs] = await Promise.all([
        this.service.buscarVagas(this.filter),
        this.service.obterFavoritos()
      ]);
      this.filteredVagas = vagas;
      this._cachedFavs = favs;

      const countEl = document.getElementById('vagasTotalCount');
      if (countEl) {
        countEl.textContent =
          this.filteredVagas.length === 1 ? '1 vaga encontrada' : `${this.filteredVagas.length} vagas encontradas`;
      }

      const favCountEl = document.getElementById('savedCountBadge');
      if (favCountEl) favCountEl.textContent = favs.length;

      if (this.filteredVagas.length === 0) {
        this.selectedVagaId = null;
        this.mobileDetailOpen = false;
      } else if (!this.filteredVagas.some((v) => v.id === this.selectedVagaId)) {
        this.selectedVagaId = this.filteredVagas[0].id;
      }

      this.syncMobileView();
      this.renderMasterList(favs);
      await this.renderDetailPanel(favs);
    }

    syncMobileView() {
      const split = document.getElementById('splitLayout');
      if (split) split.classList.toggle('mobile-detail-open', this.mobileDetailOpen);
    }

    renderMasterList(favs = this._cachedFavs || []) {
      const listEl = document.getElementById('vagasMasterList');
      if (!listEl) return;

      if (this.filteredVagas.length === 0) {
        listEl.innerHTML = `
          <div class="vagas-empty">
            <i class="fa-solid fa-magnifying-glass"></i>
            <h3>Nenhuma vaga encontrada</h3>
            <p>Tente mudar os filtros ou limpar a busca para ver todas as vagas.</p>
            <button type="button" class="btn btn-primary btn-sm" id="btnLimparLista">Limpar filtros</button>
          </div>
        `;
        document.getElementById('btnLimparLista')?.addEventListener('click', () => this.resetFilters());
        return;
      }

      listEl.innerHTML = this.filteredVagas
        .map((v) => {
          const isSelected = v.id === this.selectedVagaId;
          const isFav = favs.includes(v.id);
          const logoUrl = this.chrome.safeMediaUrl(v.empresaLogo);
          const modClass =
            v.modalidade === 'Remoto'
              ? 'badge-mod--remoto'
              : v.modalidade === 'Híbrido'
              ? 'badge-mod--hibrido'
              : 'badge-mod--presencial';

          const sx = this.service.obterVisualSetor(v.area);

          return `
            <article class="vaga-list-item sx--${sx.key} ${isSelected ? 'selected' : ''}" data-select-vaga="${this.chrome.escAttr(v.id)}" tabindex="0" aria-selected="${isSelected ? 'true' : 'false'}">
              <div class="vaga-list-top">
                <div class="vaga-list-company">
                  <div class="vaga-list-logo">
                    <img src="${this.chrome.escAttr(logoUrl)}" alt="${this.chrome.escAttr(v.empresaNome)}">
                  </div>
                  <div style="min-width:0;">
                    <h3>${this.chrome.esc(v.titulo)}</h3>
                    <div class="vaga-list-emp">${this.chrome.esc(v.empresaNome)}</div>
                  </div>
                </div>
                <button type="button" class="btn-fav ${isFav ? 'active' : ''}" data-fav-id="${this.chrome.escAttr(v.id)}" aria-label="Salvar vaga">
                  <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-bookmark"></i>
                </button>
              </div>

              <div class="vaga-badges">
                <span class="setor-chip"><i class="fa-solid ${sx.icon}"></i>${this.chrome.esc(sx.label)}</span>
                <span class="badge-mod ${modClass}">${this.chrome.esc(v.modalidade)}</span>
                <span class="badge-contrato">${this.chrome.esc(v.contrato)}</span>
              </div>

              <div class="vaga-list-bottom">
                <span class="vaga-list-sal">${this.chrome.esc(v.salario)}</span>
                <span class="vaga-list-loc">${this.chrome.esc(v.localidade)}</span>
              </div>
            </article>
          `;
        })
        .join('');
    }

    async renderDetailPanel(favsArg = null) {
      const panel = document.getElementById('vagaDetailPanel');
      if (!panel) return;
      const seq = ++this._renderSeq;

      const vaga = this.filteredVagas.find((v) => v.id === this.selectedVagaId);
      if (!vaga) {
        panel.innerHTML = `
          <div class="vagas-empty" style="border:none;">
            <i class="fa-solid fa-briefcase"></i>
            <h3>Selecione uma vaga</h3>
            <p>Escolha uma vaga na lista para ver os requisitos, o salário e os dados de contato.</p>
          </div>
        `;
        return;
      }

      const [favs, check, resumoEmp] = await Promise.all([
        favsArg ? Promise.resolve(favsArg) : this.service.obterFavoritos(),
        vaga.status && vaga.status !== 'aberta'
          ? Promise.resolve({ ok: false, motivo: 'fechada' })
          : this.service.podeCandidatar(vaga.id),
        this.service.obterResumoEmpresa(vaga.empresaId, vaga.id)
      ]);
      if (seq !== this._renderSeq) return; // descartado por troca mais recente

      const isFav = favs.includes(vaga.id);
      const sx = this.service.obterVisualSetor(vaga.area);
      const logoUrl = this.chrome.safeMediaUrl(vaga.empresaLogo);
      panel.className = `vaga-detail-panel sx--${sx.key}`;
      const user = this.service.obterUsuarioLogado();
      const podeSalvar = !user || user.role === 'candidato';
      const next = encodeURIComponent(`vagas.html?vaga=${vaga.id}`);
      const applyBtn = {
        login: `<a class="btn btn-primary btn-sm" href="login.html?next=${next}"><i class="fa-solid fa-right-to-bracket"></i> Entre para se candidatar</a>`,
        perfil:
          user?.role === 'empresa'
            ? `<a class="btn btn-outline btn-sm" href="painel.html"><i class="fa-solid fa-gauge"></i> Painel da empresa</a>`
            : `<a class="btn btn-outline btn-sm" href="painel.html#moderacao"><i class="fa-solid fa-shield-halved"></i> Moderar vagas</a>`,
        duplicada: `<button type="button" class="btn btn-outline btn-sm" disabled><i class="fa-solid fa-circle-check"></i> Você já se candidatou</button>`,
        fechada: `<button type="button" class="btn btn-outline btn-sm" disabled>Vaga encerrada</button>`
      }[check.motivo] || `<button type="button" class="btn btn-primary btn-sm" id="btnToggleApply"><i class="fa-solid fa-paper-plane"></i> Candidatar-se</button>`;

      panel.innerHTML = `
        <button type="button" class="btn btn-outline btn-sm detail-mobile-back" id="btnVoltarLista">
          <i class="fa-solid fa-arrow-left"></i> Voltar para a lista
        </button>

        <div class="detail-header">
          <div class="detail-brand">
            <div class="detail-logo">
              <img src="${this.chrome.escAttr(logoUrl)}" alt="${this.chrome.escAttr(vaga.empresaNome)}">
            </div>
            <div style="min-width:0;">
              <h2>${this.chrome.esc(vaga.titulo)}</h2>
              <div class="detail-company-line">
                ${this.chrome.esc(vaga.empresaNome)}
                <span class="setor-chip setor-chip--sm"><i class="fa-solid ${sx.icon}"></i>${this.chrome.esc(sx.label)}</span>
              </div>
            </div>
          </div>

          ${
            podeSalvar
              ? `<button type="button" class="btn-fav ${isFav ? 'active' : ''}" data-fav-id="${this.chrome.escAttr(vaga.id)}" aria-label="Salvar vaga">
            <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-bookmark"></i>
          </button>`
              : ''
          }
        </div>

        <div class="detail-meta-strip">
          <div class="detail-meta-item">
            <span>Salário</span>
            <strong class="sal">${this.chrome.esc(vaga.salario)}</strong>
          </div>
          <div class="detail-meta-item">
            <span>Local</span>
            <strong>${this.chrome.esc(vaga.localidade)}</strong>
          </div>
          <div class="detail-meta-item">
            <span>Horário</span>
            <strong>${this.chrome.esc(vaga.horario)}</strong>
          </div>
          <div class="detail-meta-item">
            <span>Regime</span>
            <strong>${this.chrome.esc(vaga.contrato)} (${this.chrome.esc(vaga.modalidade)})</strong>
          </div>
        </div>

        <div class="detail-section">
          <h3>Sobre a vaga</h3>
          <p>${this.chrome.esc(vaga.descricao)}</p>
        </div>

        <div class="detail-two-col">
          <div class="detail-section" style="margin-bottom:0;">
            <h3>Requisitos</h3>
            <ul class="detail-list">
              ${vaga.requisitos.map((r) => `<li><i class="fa-solid fa-check"></i><span>${this.chrome.esc(r)}</span></li>`).join('')}
            </ul>
          </div>
          <div class="detail-section" style="margin-bottom:0;">
            <h3>Benefícios</h3>
            <ul class="detail-list">
              ${vaga.beneficios.map((b) => `<li><i class="fa-solid fa-check"></i><span>${this.chrome.esc(b)}</span></li>`).join('')}
            </ul>
          </div>
        </div>

        <div class="detail-actions-bar">
          <div class="detail-contact-inline">
            Contato da empresa
            <strong>${this.chrome.esc(vaga.contato)}</strong>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="btnCopiarContato" data-contato="${this.chrome.escAttr(vaga.contato)}">
              <i class="fa-regular fa-copy"></i> Copiar
            </button>
            ${applyBtn}
          </div>
        </div>

        ${
          check.ok
            ? `<form id="formCandidaturaDetalhe" class="apply-drawer hidden" novalidate>
          <strong style="font-size:0.92rem;">Enviar candidatura para ${this.chrome.esc(vaga.empresaNome)}</strong>
          <div class="apply-grid">
            <div class="apply-field">
              <label for="detNome">Nome completo *</label>
              <input id="detNome" type="text" placeholder="Seu nome" value="${this.chrome.escAttr(user?.nome || '')}" required>
            </div>
            <div class="apply-field">
              <label for="detEmail">E-mail *</label>
              <input id="detEmail" type="email" placeholder="voce@email.com" value="${this.chrome.escAttr(user?.email || '')}" required>
            </div>
            <div class="apply-field">
              <label for="detTel">Telefone / WhatsApp</label>
              <input id="detTel" type="tel" placeholder="(16) 99999-9999" value="${this.chrome.escAttr(user?.telefone || '')}">
            </div>
          </div>
          <div class="apply-extra">
            <div class="apply-field">
              <label for="detLink">Link do currículo, LinkedIn ou portfólio <span class="opt-tag">(opcional)</span></label>
              <input id="detLink" type="url" placeholder="https://linkedin.com/in/seu-perfil">
            </div>
            <div class="apply-field">
              <label for="detApr">Apresentação curta <span class="opt-tag">(opcional · <span id="detAprCount">0</span>/300)</span></label>
              <textarea id="detApr" rows="2" maxlength="300" placeholder="Conte brevemente sua experiência ou disponibilidade para a vaga..."></textarea>
            </div>
          </div>
          <div id="detFeedback" class="form-feedback" aria-live="polite"></div>
          <button type="submit" class="btn btn-accent btn-sm"><i class="fa-solid fa-paper-plane"></i> Confirmar envio</button>
        </form>`
            : ''
        }

        ${this.renderEmpresaBloco(resumoEmp, sx)}
      `;

      document.getElementById('btnVoltarLista')?.addEventListener('click', () => {
        this.mobileDetailOpen = false;
        this.syncMobileView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      document.getElementById('btnToggleApply')?.addEventListener('click', () => {
        const form = document.getElementById('formCandidaturaDetalhe');
        if (!form) return;
        form.classList.toggle('hidden');
        if (!form.classList.contains('hidden')) {
          form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          document.getElementById('detNome')?.focus();
        }
      });

      document.getElementById('detApr')?.addEventListener('input', (e) => {
        const c = document.getElementById('detAprCount');
        if (c) c.textContent = String(e.target.value.length);
      });

      document.getElementById('btnCopiarContato')?.addEventListener('click', (e) => {
        const btn = e.currentTarget;
        const val = btn.getAttribute('data-contato') || '';
        const fallbackCopy = () => {
          const ta = document.createElement('textarea');
          ta.value = val;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); } catch (err) {}
          ta.remove();
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(val).catch(fallbackCopy);
        } else {
          fallbackCopy();
        }

        btn.classList.add('is-copied');
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Copiado!';
        btn.setAttribute('aria-label', `Contato copiado: ${val}`);
        clearTimeout(this._copyBtnT);
        this._copyBtnT = setTimeout(() => {
          btn.classList.remove('is-copied');
          btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copiar';
          btn.removeAttribute('aria-label');
        }, 2200);
        this.chrome.showToast(`Contato copiado: ${val}`);
      });

      document.getElementById('formCandidaturaDetalhe')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const submitBtn = form.querySelector('button[type="submit"]');
        const fb = document.getElementById('detFeedback');
        this.chrome.setButtonLoading(submitBtn, true, 'Enviando...');
        try {
          await this.service.registrarCandidatura({
            vagaId: vaga.id,
            nome: document.getElementById('detNome')?.value,
            email: document.getElementById('detEmail')?.value,
            telefone: document.getElementById('detTel')?.value,
            linkCurriculo: document.getElementById('detLink')?.value,
            apresentacao: document.getElementById('detApr')?.value
          });
          this.chrome.showToast(`Candidatura enviada para ${vaga.empresaNome}.`);
          await this.renderDetailPanel();
        } catch (err) {
          this.chrome.setButtonLoading(submitBtn, false);
          if (fb) {
            fb.className = 'form-feedback error';
            fb.textContent = err.message;
          }
        }
      });
    }

    renderEmpresaBloco(resumo, sx) {
      const emp = resumo?.empresa;
      if (!emp) return '';
      const perfil = resumo.perfil || {};
      const outras = (resumo.outrasVagas || []).slice(0, 4);
      const logoUrl = this.chrome.safeMediaUrl(emp.logoUrl);

      const stats = [
        resumo.anosMercado ? { icon: 'fa-calendar-check', valor: `${resumo.anosMercado} anos`, rotulo: 'de mercado' } : null,
        perfil.porte
          ? { icon: 'fa-building', valor: perfil.porte, rotulo: perfil.colaboradores ? `${perfil.colaboradores} colaboradores` : 'porte' }
          : null,
        { icon: 'fa-briefcase', valor: `${resumo.totalAbertas}`, rotulo: resumo.totalAbertas === 1 ? 'vaga aberta' : 'vagas abertas' },
        { icon: 'fa-location-dot', valor: emp.cidade, rotulo: 'sede' }
      ].filter(Boolean);

      return `
        <section class="empresa-bloco" aria-label="Sobre a empresa">
          <div class="empresa-bloco-head">
            <div class="empresa-bloco-id">
              <div class="detail-logo"><img src="${this.chrome.escAttr(logoUrl)}" alt=""></div>
              <div>
                <span class="empresa-bloco-kicker">Sobre a empresa</span>
                <h3>${this.chrome.esc(emp.nome)} ${emp.verificada ? '<i class="fa-solid fa-circle-check empresa-verificada" title="Empresa verificada"></i>' : ''}</h3>
              </div>
            </div>
            <span class="setor-chip"><i class="fa-solid ${sx.icon}"></i>${this.chrome.esc(sx.label)}</span>
          </div>

          ${perfil.destaque ? `<p class="empresa-bloco-destaque"><i class="fa-solid fa-award"></i> ${this.chrome.esc(perfil.destaque)}</p>` : ''}
          <p class="empresa-bloco-desc">${this.chrome.esc(emp.descricao)}</p>

          <div class="empresa-stats">
            ${stats
              .map(
                (st) => `
              <div class="empresa-stat">
                <i class="fa-solid ${st.icon}"></i>
                <div><strong>${this.chrome.esc(st.valor)}</strong><span>${this.chrome.esc(st.rotulo)}</span></div>
              </div>`
              )
              .join('')}
          </div>

          ${perfil.cultura ? `<div class="empresa-cultura"><i class="fa-solid fa-people-group"></i><div><strong>Cultura</strong><span>${this.chrome.esc(perfil.cultura)}</span></div></div>` : ''}

          <div class="empresa-outras">
            <h4>Outras vagas abertas na ${this.chrome.esc(emp.nome)}</h4>
            ${
              outras.length
                ? `<ul class="empresa-outras-list">
                ${outras
                  .map(
                    (o) => `
                  <li>
                    <button type="button" class="empresa-outra" data-goto-vaga="${this.chrome.escAttr(o.id)}">
                      <span class="empresa-outra-main">
                        <strong>${this.chrome.esc(o.titulo)}</strong>
                        <span>${this.chrome.esc(o.modalidade)} · ${this.chrome.esc(o.contrato)} · ${this.chrome.esc(o.salario)}</span>
                      </span>
                      <i class="fa-solid fa-arrow-right"></i>
                    </button>
                  </li>`
                  )
                  .join('')}
              </ul>`
                : `<p class="empresa-outras-empty"><i class="fa-regular fa-bell"></i> Esta é a única vaga aberta da empresa no momento.</p>`
            }
          </div>
        </section>
      `;
    }

    async selectVaga(id, { preview = false } = {}) {
      if (!id || id === this.selectedVagaId) return;
      this.selectedVagaId = id;
      document.querySelectorAll('#vagasMasterList [data-select-vaga]').forEach((el) => {
        const on = el.getAttribute('data-select-vaga') === id;
        el.classList.toggle('selected', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      const panel = document.getElementById('vagaDetailPanel');
      await this.renderDetailPanel();
      if (panel) {
        panel.classList.remove('is-swapping');
        void panel.offsetWidth;
        panel.classList.add('is-swapping');
        if (!preview) panel.scrollTop = 0;
      }
    }

    canHoverPreview() {
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return false;
      if (window.innerWidth <= 860) return false;
      const form = document.getElementById('formCandidaturaDetalhe');
      if (form && !form.classList.contains('hidden')) return false;
      const panel = document.getElementById('vagaDetailPanel');
      return !(panel && panel.contains(document.activeElement) && document.activeElement !== document.body);
    }

    bindEvents() {
      document.getElementById('filtroBusca')?.addEventListener('input', (e) => {
        this.filter.termo = e.target.value;
        this.refresh();
      });
      document.getElementById('filtroArea')?.addEventListener('change', (e) => {
        this.filter.area = e.target.value;
        this.refresh();
      });
      document.getElementById('filtroModalidade')?.addEventListener('change', (e) => {
        this.filter.modalidade = e.target.value;
        this.refresh();
      });
      document.getElementById('filtroContrato')?.addEventListener('change', (e) => {
        this.filter.contrato = e.target.value;
        this.refresh();
      });
      document.getElementById('filtroOrdenacao')?.addEventListener('change', (e) => {
        this.filter.ordenacao = e.target.value;
        this.refresh();
      });
      document.getElementById('btnResetFiltros')?.addEventListener('click', () => this.resetFilters());

      document.getElementById('btnApenasSalvas')?.addEventListener('click', (e) => {
        this.filter.apenasSalvas = !this.filter.apenasSalvas;
        e.currentTarget.classList.toggle('active', this.filter.apenasSalvas);
        this.refresh();
      });

      document.getElementById('vagasMasterList')?.addEventListener('click', async (e) => {
        const favBtn = e.target.closest('[data-fav-id]');
        if (favBtn) {
          e.stopPropagation();
          await this.toggleFav(favBtn.getAttribute('data-fav-id'));
          return;
        }
        const item = e.target.closest('[data-select-vaga]');
        if (item) {
          this.selectedVagaId = item.getAttribute('data-select-vaga');
          if (window.innerWidth <= 860) {
            this.mobileDetailOpen = true;
            this.syncMobileView();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          this.renderMasterList();
          await this.renderDetailPanel();
        }
      });

      const masterList = document.getElementById('vagasMasterList');
      masterList?.addEventListener('mouseover', (e) => {
        const item = e.target.closest('[data-select-vaga]');
        if (!item || !this.canHoverPreview()) return;
        clearTimeout(this._hoverT);
        this._hoverT = setTimeout(() => this.selectVaga(item.getAttribute('data-select-vaga'), { preview: true }), 110);
      });
      masterList?.addEventListener('mouseleave', () => clearTimeout(this._hoverT));
      masterList?.addEventListener('keydown', (e) => {
        const item = e.target.closest('[data-select-vaga]');
        if (!item) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          item.click();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const sib = e.key === 'ArrowDown' ? item.nextElementSibling : item.previousElementSibling;
          if (sib?.hasAttribute('data-select-vaga')) {
            sib.focus();
            if (window.innerWidth > 860) this.selectVaga(sib.getAttribute('data-select-vaga'));
          }
        }
      });

      document.getElementById('vagaDetailPanel')?.addEventListener('click', async (e) => {
        const favBtn = e.target.closest('[data-fav-id]');
        if (favBtn) {
          await this.toggleFav(favBtn.getAttribute('data-fav-id'));
          return;
        }
        const goto = e.target.closest('[data-goto-vaga]');
        if (goto) {
          const id = goto.getAttribute('data-goto-vaga');
          if (!this.filteredVagas.some((v) => v.id === id)) {
            this.selectedVagaId = id;
            await this.resetFilters(true);
          } else {
            await this.selectVaga(id);
          }
          document.querySelector(`#vagasMasterList [data-select-vaga="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          const panel = document.getElementById('vagaDetailPanel');
          if (panel) panel.scrollTop = 0;
          if (window.innerWidth <= 860) window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }

    async toggleFav(id) {
      let favs;
      try {
        favs = await this.service.alternarFavorito(id);
      } catch (err) {
        this.chrome.showToast(err.message);
        return;
      }
      await this.refresh();
      this.chrome.showToast(favs.includes(id) ? 'Vaga salva nos favoritos.' : 'Vaga removida dos favoritos.');
    }

    async resetFilters(keepSelection = false) {
      this.filter = { termo: '', area: 'Todas', modalidade: 'Todas', contrato: 'Todos', ordenacao: 'recentes', apenasSalvas: false };
      const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) {
          el.value = v;
          el.dispatchEvent(new Event('change', { bubbles: false }));
        }
      };
      const b = document.getElementById('filtroBusca');
      if (b) b.value = '';
      setVal('filtroArea', 'Todas');
      setVal('filtroModalidade', 'Todas');
      setVal('filtroContrato', 'Todos');
      setVal('filtroOrdenacao', 'recentes');
      document.getElementById('btnApenasSalvas')?.classList.remove('active');
      if (!keepSelection) this.mobileDetailOpen = false;
      await this.refresh();
    }
  }

  const controller = new VagasController();
  global.WorkIN.vagasController = controller;
  document.addEventListener('DOMContentLoaded', () => controller.init());
})(window);
