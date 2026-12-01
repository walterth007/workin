/**
 * WorkIN - HomeController (index.html)
 * Visitante/Candidato: abertura da marca (~1,5s, 1x por sessao), hero alternavel estatico, areas clicaveis,
 * vagas em destaque por setor e carrossel de empresas parceiras.
 * Empresa/Admin: redireciona imediatamente para o painel dedicado.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  class HomeController {
    constructor(service = global.WorkIN.service, chrome = global.WorkIN.chrome) {
      this.service = service;
      this.chrome = chrome;
    }

    async init() {
      this.chrome.bindChrome();
      const navbar = document.querySelector('.navbar');
      window.addEventListener('scroll', () => {
        navbar?.classList.toggle('scrolled', window.scrollY > 12);
      });

      const user = this.service.obterUsuarioLogado();
      if (user?.role === 'empresa') {
        location.replace('painel.html#inicio');
        return;
      }
      if (user?.role === 'admin') {
        location.replace('painel.html#geral');
        return;
      }

      this.runIntro();
      this.initHeroSlider();
      await this.renderCandidateHome(user);
    }

    /* ==================== INTRO: ABERTURA DA MARCA (~1,5s, 1x POR SESSAO) ====================
     * A coreografia de entrada e 100% CSS (transform/opacity no compositor), entao segue fluida
     * mesmo com a home carregando dados em paralelo. Aqui so marcamos o inicio, o momento da saida
     * e a iris: um clip-path evenodd (tela inteira menos um circulo) que cresce a partir do centro
     * da logo e revela a home por baixo. Sem suporte a path() animado, a saida vira um fade. */
    runIntro() {
      const root = document.documentElement;
      const splash = document.getElementById('introSplash');
      if (!splash || !root.classList.contains('intro-pending')) return;

      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const HOLD_MS = reduce ? 700 : 1120; // inicio da saida (mesmo valor de --intro-hold)
      const EXIT_MS = reduce ? 220 : 380; // 1120 + 380 = 1,5s
      const SKIP_EXIT_MS = 260;
      const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)'; // --ease-in-out
      const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'; // --ease-out
      let closed = false;
      let holdTimer = null;

      const onKey = (e) => {
        if (e.key === 'Escape') close(true);
      };

      const finish = () => {
        root.classList.remove('intro-pending', 'intro-revealing');
        splash.remove();
      };

      const irisPath = (w, h, cx, cy, r) =>
        `path(evenodd, "M0 0H${w}V${h}H0Z M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z")`;

      const openIris = (duration) => {
        if (reduce || typeof splash.animate !== 'function') return null;
        if (!(window.CSS && CSS.supports('clip-path', 'path(evenodd, "M0 0H1V1Z")'))) return null;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const stage = splash.querySelector('.intro-stage')?.getBoundingClientRect();
        const cx = stage ? stage.left + stage.width / 2 : w / 2;
        const cy = stage ? stage.top + stage.height / 2 : h / 2;
        const rMax = Math.ceil(Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy))) + 2;
        try {
          return splash.animate(
            [{ clipPath: irisPath(w, h, cx, cy, 0.5) }, { clipPath: irisPath(w, h, cx, cy, rMax) }],
            { duration, easing: EASE_IN_OUT, fill: 'forwards' }
          );
        } catch (e) {
          return null;
        }
      };

      const close = (skipped) => {
        if (closed) return;
        closed = true;
        clearTimeout(holdTimer);
        window.removeEventListener('keydown', onKey);
        try {
          sessionStorage.setItem('workin-intro-seen', '1');
        } catch (e) {}

        const duration = skipped ? SKIP_EXIT_MS : EXIT_MS;
        splash.style.setProperty('--intro-exit', `${duration}ms`);
        splash.classList.add('is-leaving');
        root.classList.add('intro-revealing'); // o hero entra em cascata enquanto a iris abre

        const iris = openIris(duration);
        if (!iris) {
          splash.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration, easing: EASE_OUT, fill: 'forwards' });
        }
        setTimeout(finish, duration + 40);
      };

      splash.querySelector('[data-intro-skip]')?.addEventListener('click', () => close(true));
      window.addEventListener('keydown', onKey);

      requestAnimationFrame(() => {
        splash.classList.add('is-playing');
        holdTimer = setTimeout(() => close(false), HOLD_MS);
      });
    }

    /* ==================== HERO: ALTERNANCIA CANDIDATO <-> EMPRESA ==================== */
    initHeroSlider() {
      const hero = document.getElementById('heroSlider');
      if (!hero) return;
      const slides = Array.from(hero.querySelectorAll('[data-hero-slide]'));
      const tabs = Array.from(hero.querySelectorAll('[data-hero-go]'));
      const dots = Array.from(hero.querySelectorAll('.hero-progress-dot'));
      if (slides.length < 2) return;

      this.heroIndex = 0;
      const go = (target, dir) => {
        const next = (target + slides.length) % slides.length;
        if (next === this.heroIndex) return;
        const direction = dir || (next > this.heroIndex ? 1 : -1);
        hero.style.setProperty('--hero-dir', direction);
        hero.setAttribute('data-hero-active', String(next));

        slides.forEach((slide, i) => {
          const active = i === next;
          slide.classList.toggle('is-active', active);
          slide.classList.toggle('is-leaving', i === this.heroIndex);
          slide.setAttribute('aria-hidden', active ? 'false' : 'true');
          if (active) slide.removeAttribute('inert');
          else slide.setAttribute('inert', '');
        });
        tabs.forEach((t, i) => {
          t.classList.toggle('is-active', i === next);
          t.setAttribute('aria-selected', i === next ? 'true' : 'false');
        });
        dots.forEach((d, i) => d.classList.toggle('is-active', i === next));

        clearTimeout(this._heroLeaveT);
        this._heroLeaveT = setTimeout(() => slides.forEach((s) => s.classList.remove('is-leaving')), 520);
        this.heroIndex = next;
      };

      hero.setAttribute('data-hero-active', '0');
      tabs.forEach((t) => t.addEventListener('click', () => go(Number(t.getAttribute('data-hero-go')))));
      hero.querySelector('[data-hero-prev]')?.addEventListener('click', () => go(this.heroIndex - 1, -1));
      hero.querySelector('[data-hero-next]')?.addEventListener('click', () => go(this.heroIndex + 1, 1));

      hero.querySelector('.hero-switch')?.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') go(this.heroIndex + 1, 1);
        if (e.key === 'ArrowLeft') go(this.heroIndex - 1, -1);
      });

      let startX = null;
      hero.addEventListener('touchstart', (e) => (startX = e.touches[0].clientX), { passive: true });
      hero.addEventListener('touchend', (e) => {
        if (startX === null) return;
        const dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 60) go(this.heroIndex + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        startX = null;
      });
    }

    /* ==================== HOME: VISITANTE / CANDIDATO ==================== */
    async renderCandidateHome(user) {
      const empBand = document.getElementById('empresaInviteBand');
      if (empBand) empBand.style.display = user ? 'none' : '';

      try {
        const todas = await this.service.buscarVagas({});
        const btnTodas = document.getElementById('btnVerTodasCount');
        if (btnTodas) btnTodas.textContent = `Ver todas (${todas.length})`;
      } catch (e) {}

      await Promise.all([this.renderSetores(), this.renderVagasRecentes(), this.renderEmpresas()]);
      this.bindCandidateEvents();
    }

    async renderSetores() {
      const grid = document.getElementById('setoresGrid');
      if (!grid) return;

      const setores = await this.service.listarSetores();
      grid.innerHTML = setores
        .map((s) => {
          const href = `vagas.html?setor=${encodeURIComponent(s.query || s.nome)}`;
          const foto = this.chrome.safeMediaUrl(s.foto, '');
          return `
            <a class="setor-showcase-item setor-tone--${this.chrome.escAttr(s.color)}" href="${href}" aria-label="Ver vagas de ${this.chrome.escAttr(s.nome)} (${s.vagas} ${s.vagas === 1 ? 'vaga aberta' : 'vagas abertas'})">
              <div class="setor-mask-wrap">
                <div class="setor-avatar-mask">
                  <img src="${this.chrome.escAttr(foto)}" alt="Profissional atuando em ${this.chrome.escAttr(s.nome)}" loading="lazy" decoding="async">
                </div>
                <span class="setor-badge-icon" aria-hidden="true">
                  <i class="fa-solid ${this.chrome.escAttr(s.icon)}"></i>
                </span>
              </div>
              <div class="setor-showcase-caption">
                <strong class="setor-showcase-name">${this.chrome.esc(s.nome)}</strong>
                <span class="setor-showcase-meta">${s.vagas} ${s.vagas === 1 ? 'vaga aberta' : 'vagas abertas'}</span>
              </div>
            </a>
          `;
        })
        .join('');
    }

    getSectorMeta(area) {
      const a = String(area || '').toLowerCase();
      if (a.includes('tec')) return { tone: 'blue', icon: 'fa-laptop-code', label: 'Tecnologia' };
      if (a.includes('ind') || a.includes('metal')) return { tone: 'slate', icon: 'fa-industry', label: 'Indústria' };
      if (a.includes('agro')) return { tone: 'green', icon: 'fa-seedling', label: 'Agronegócio' };
      if (a.includes('saú') || a.includes('sau')) return { tone: 'rose', icon: 'fa-heart-pulse', label: 'Saúde' };
      if (a.includes('design') || a.includes('mark')) return { tone: 'purple', icon: 'fa-pen-nib', label: 'Design' };
      if (a.includes('log')) return { tone: 'amber', icon: 'fa-truck-fast', label: 'Logística' };
      if (a.includes('const')) return { tone: 'orange', icon: 'fa-helmet-safety', label: 'Construção Civil' };
      if (a.includes('edu')) return { tone: 'indigo', icon: 'fa-graduation-cap', label: 'Educação' };
      if (a.includes('alim')) return { tone: 'gold', icon: 'fa-utensils', label: 'Alimentação' };
      if (a.includes('ener')) return { tone: 'teal', icon: 'fa-solar-panel', label: 'Energia Solar' };
      return { tone: 'blue', icon: 'fa-briefcase', label: area || 'Geral' };
    }

    async renderVagasRecentes() {
      const grid = document.getElementById('vagasGrid');
      if (!grid) return;

      const [destaques, favs] = await Promise.all([
        this.service.buscarVagas({}, { apenasDestaque: true }),
        this.service.obterFavoritos()
      ]);
      const vagas = destaques.slice(0, 3);

      grid.innerHTML = vagas
        .map((v) => {
          const isFav = favs.includes(v.id);
          const sec = this.getSectorMeta(v.area);
          const logoUrl = this.chrome.safeMediaUrl(v.empresaLogo);
          const modClass =
            v.modalidade === 'Remoto'
              ? 'badge-mod--remoto'
              : v.modalidade === 'Híbrido'
              ? 'badge-mod--hibrido'
              : 'badge-mod--presencial';

          return `
            <article class="vaga-card setor-tone--${sec.tone}">
              <div class="vaga-header">
                <div class="vaga-company">
                  <div class="vaga-company-logo">
                    <img src="${this.chrome.escAttr(logoUrl)}" alt="${this.chrome.escAttr(v.empresaNome)}" loading="lazy">
                  </div>
                  <div style="min-width:0;">
                    <span class="vaga-company-name">${this.chrome.esc(v.empresaNome)}</span>
                    <span class="vaga-meta-line"><i class="fa-solid fa-location-dot"></i> ${this.chrome.esc(v.localidade)}</span>
                  </div>
                </div>
                <button type="button" class="btn-fav ${isFav ? 'active' : ''}" data-fav-id="${this.chrome.escAttr(v.id)}" aria-label="Salvar vaga">
                  <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-bookmark"></i>
                </button>
              </div>

              <div class="vaga-badges">
                <span class="badge-sector"><i class="fa-solid ${sec.icon}"></i> ${this.chrome.esc(sec.label)}</span>
                <span class="badge-mod ${modClass}">${this.chrome.esc(v.modalidade)}</span>
                <span class="badge-contrato">${this.chrome.esc(v.contrato)}</span>
              </div>

              <h3 class="vaga-titulo">${this.chrome.esc(v.titulo)}</h3>
              <p class="vaga-resumo">${this.chrome.esc(v.descricao)}</p>

              <div class="vaga-footer">
                <div class="vaga-sal-group">
                  <span class="vaga-sal-label">Faixa salarial</span>
                  <strong class="vaga-salario">${this.chrome.esc(v.salario)}</strong>
                </div>
                <a href="vagas.html?vaga=${encodeURIComponent(v.id)}" class="btn btn-primary btn-sm">Ver vaga <i class="fa-solid fa-arrow-right"></i></a>
              </div>
            </article>
          `;
        })
        .join('');
    }

    async renderEmpresas() {
      const marquee = document.getElementById('empresasMarquee');
      if (!marquee) return;

      const empresas = await this.service.listarEmpresasComResumo();
      if (!empresas || !empresas.length) return;

      const row1 = empresas;
      const half = Math.ceil(empresas.length / 2);
      const row2 = [...empresas.slice(half), ...empresas.slice(0, half)];

      const renderGroup = (list, isClone = false) => `
        <div class="parceiros-group"${isClone ? ' aria-hidden="true"' : ''}>
          ${list
            .map((emp) => {
              const logo = this.chrome.safeMediaUrl(emp.logoUrl);
              return `
                <a class="parceiro-item" href="vagas.html?setor=${encodeURIComponent(emp.setorQuery)}" title="Ver vagas de ${this.chrome.escAttr(emp.nome)} (${this.chrome.escAttr(emp.setor)})"${isClone ? ' tabindex="-1"' : ''}>
                  <img class="parceiro-logo" src="${this.chrome.escAttr(logo)}" alt="${isClone ? '' : this.chrome.escAttr(emp.nome)}" loading="lazy" decoding="async">
                  <span class="parceiro-nome">${this.chrome.esc(emp.nome)}</span>
                </a>
              `;
            })
            .join('')}
        </div>
      `;

      marquee.innerHTML = `
        <div class="parceiros-row">
          <div class="parceiros-track parceiros-track--left">
            ${renderGroup(row1, false)}
            ${renderGroup(row1, true)}
          </div>
        </div>
        <div class="parceiros-row parceiros-row--reverse">
          <div class="parceiros-track parceiros-track--right">
            ${renderGroup(row2, false)}
            ${renderGroup(row2, true)}
          </div>
        </div>
      `;
    }

    bindCandidateEvents() {
      document.getElementById('heroSearchForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const termo = document.getElementById('heroSearchInput')?.value?.trim() || '';
        window.location.href = termo ? `vagas.html?q=${encodeURIComponent(termo)}` : 'vagas.html';
      });

      document.querySelectorAll('[data-quick-url]').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.location.href = btn.getAttribute('data-quick-url');
        });
      });

      document.getElementById('vagasGrid')?.addEventListener('click', async (e) => {
        const favBtn = e.target.closest('[data-fav-id]');
        if (!favBtn) return;
        const id = favBtn.getAttribute('data-fav-id');
        try {
          const favs = await this.service.alternarFavorito(id);
          const isFav = favs.includes(id);
          favBtn.classList.toggle('active', isFav);
          const icon = favBtn.querySelector('i');
          if (icon) icon.className = `${isFav ? 'fa-solid' : 'fa-regular'} fa-bookmark`;
          this.chrome.showToast(isFav ? 'Vaga salva nos favoritos.' : 'Vaga removida dos favoritos.');
        } catch (err) {
          this.chrome.showToast(err.message);
        }
      });
    }
  }

  const controller = new HomeController();
  global.WorkIN.homeController = controller;
  document.addEventListener('DOMContentLoaded', () => controller.init());
})(window);
