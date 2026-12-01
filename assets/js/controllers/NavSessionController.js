/**
 * WorkIN - NavSessionController
 * Adapta cabecalho, menu lateral mobile e rodape conforme o perfil logado:
 *  - Visitante: busca de vagas + entrada para candidatos e empresas
 *  - Candidato: inicio, vagas, candidaturas e conta
 *  - Empresa:   acesso exclusivo a area da empresa (sem busca publica de vagas)
 *  - Admin:     acesso exclusivo a gestao da plataforma
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  const ROLE_LABEL = {
    candidato: 'Candidato',
    empresa: 'Empresa',
    admin: 'Administrador'
  };

  const ROLE_TAGLINE = {
    visitante: 'Conectando você ao trabalho',
    candidato: 'Área do candidato',
    empresa: 'Portal da empresa',
    admin: 'Administração'
  };

  class NavSessionController {
    constructor(service = global.WorkIN.service) {
      this.service = service;
    }

    currentPage() {
      const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
      return file || 'index.html';
    }

    currentHash() {
      return (location.hash || '').replace('#', '').toLowerCase();
    }

    firstName(user) {
      return String(user?.nome || 'Conta').replace(/\(.*?\)/g, '').trim().split(' ')[0] || 'Conta';
    }

    isLinkActive(href) {
      const page = this.currentPage();
      const hash = this.currentHash();
      const [targetPage, targetHash] = href.split('#');
      if (targetPage !== page) return false;
      if (!targetHash) return !hash || page !== 'painel.html';
      return hash === targetHash;
    }

    getNavItems(user) {
      if (!user) {
        return [
          { href: 'index.html', label: 'Início', icon: 'fa-house' },
          { href: 'vagas.html', label: 'Vagas', icon: 'fa-briefcase' },
          { href: 'sobre.html', label: 'Sobre', icon: 'fa-book-open' }
        ];
      }
      if (user.role === 'empresa') {
        return [];
      }
      if (user.role === 'admin') {
        return [];
      }
      return [
        { href: 'index.html', label: 'Início', icon: 'fa-house' },
        { href: 'vagas.html', label: 'Vagas', icon: 'fa-briefcase' },
        { href: 'painel.html#candidaturas', label: 'Candidaturas', icon: 'fa-paper-plane' },
        { href: 'sobre.html', label: 'Sobre', icon: 'fa-book-open' }
      ];
    }

    getDrawerItems(user) {
      if (user?.role === 'empresa') {
        return [
          { href: 'painel.html#inicio', label: 'Início', icon: 'fa-house' },
          { href: 'painel.html#vagas', label: 'Minhas vagas', icon: 'fa-briefcase' },
          { href: 'painel.html#candidatos', label: 'Candidatos', icon: 'fa-users' },
          { href: 'painel.html#publicar', label: 'Publicar vaga', icon: 'fa-plus' },
          { href: 'painel.html#conta', label: 'Dados da empresa', icon: 'fa-building' },
          { href: 'sobre.html', label: 'Sobre o WorkIN', icon: 'fa-book-open' }
        ];
      }
      if (user?.role === 'admin') {
        return [
          { href: 'painel.html#geral', label: 'Início', icon: 'fa-house' },
          { href: 'painel.html#usuarios', label: 'Usuários', icon: 'fa-users-gear' },
          { href: 'painel.html#moderacao', label: 'Moderar vagas', icon: 'fa-shield-halved' },
          { href: 'painel.html#empresas', label: 'Empresas', icon: 'fa-building' },
          { href: 'sobre.html', label: 'Sobre o WorkIN', icon: 'fa-book-open' }
        ];
      }
      return this.getNavItems(user);
    }

    render() {
      const user = this.service.obterUsuarioLogado();
      const roleKey = user ? user.role : 'visitante';
      document.documentElement.setAttribute('data-role', roleKey);

      const tagline = document.querySelector('.brand-tagline');
      if (tagline) tagline.textContent = ROLE_TAGLINE[roleKey] || ROLE_TAGLINE.visitante;

      const items = this.getNavItems(user);
      const brandLink = document.querySelector('.navbar .brand');
      if (brandLink) {
        brandLink.setAttribute('href', user?.role === 'empresa' ? 'painel.html#inicio' : user?.role === 'admin' ? 'painel.html#geral' : 'index.html');
      }
      this.renderDesktopNav(items);
      this.renderHeaderActions(user);
      this.renderDrawer(this.getDrawerItems(user), user);
      this.renderFooter(user);
    }

    renderDesktopNav(items) {
      const ul = document.querySelector('.navbar .nav-links');
      if (!ul) return;
      ul.innerHTML = items
        .map(
          (item) =>
            `<li><a href="${item.href}" class="${this.isLinkActive(item.href) ? 'active' : ''}">${this.esc(item.label)}</a></li>`
        )
        .join('');
    }

    renderHeaderActions(user) {
      const actions = document.querySelector('.navbar .nav-actions');
      if (!actions) return;

      actions.querySelectorAll('[data-nav-dynamic]').forEach((el) => el.remove());
      const legacyBtn = actions.querySelector('a[href="login.html"], a[data-nav-account]');
      if (legacyBtn) legacyBtn.remove();

      const menuTrigger = actions.querySelector('.menu-trigger');
      const insertBefore = (el) => {
        if (menuTrigger) actions.insertBefore(el, menuTrigger);
        else actions.appendChild(el);
      };

      if (!user) {
        const empLink = document.createElement('a');
        empLink.href = 'login.html?tab=cadastro&role=empresa';
        empLink.className = 'btn btn-ghost btn-sm nav-hide-mobile';
        empLink.setAttribute('data-nav-dynamic', '1');
        empLink.textContent = 'Para empresas';
        insertBefore(empLink);

        const loginBtn = document.createElement('a');
        loginBtn.href = 'login.html';
        loginBtn.className = 'btn btn-primary btn-sm nav-hide-mobile';
        loginBtn.setAttribute('data-nav-dynamic', '1');
        loginBtn.innerHTML = '<i class="fa-regular fa-user"></i> Entrar';
        insertBefore(loginBtn);
        return;
      }

      const chrome = global.WorkIN.chrome;
      const nome = this.esc(this.firstName(user));
      const dest = user.role === 'empresa' ? 'painel.html#conta' : user.role === 'admin' ? 'painel.html#geral' : 'painel.html';
      const accBtn = document.createElement('a');
      accBtn.href = dest;
      accBtn.className = 'btn btn-outline btn-sm nav-hide-mobile';
      accBtn.setAttribute('data-nav-dynamic', '1');
      accBtn.title = `${user.nome} (${ROLE_LABEL[user.role] || ''})`;
      const foto = chrome ? chrome.safeAvatarUrl(user.fotoUrl) : '';
      accBtn.innerHTML = foto
        ? `<img class="nav-avatar" src="${this.esc(foto)}" alt=""> ${nome}`
        : `<i class="fa-solid fa-circle-user"></i> ${nome}`;
      insertBefore(accBtn);

      const logoutBtn = document.createElement('button');
      logoutBtn.type = 'button';
      logoutBtn.className = 'icon-btn nav-hide-mobile';
      logoutBtn.setAttribute('data-nav-dynamic', '1');
      logoutBtn.setAttribute('aria-label', 'Sair da conta');
      logoutBtn.title = 'Sair da conta';
      logoutBtn.innerHTML = '<i class="fa-solid fa-arrow-right-from-bracket"></i>';
      logoutBtn.addEventListener('click', () => {
        this.service.sair();
        location.href = 'index.html';
      });
      insertBefore(logoutBtn);
    }

    renderDrawer(items, user) {
      const aside = document.getElementById('menuLateral');
      if (!aside) return;

      const ul = aside.querySelector('ul');
      if (ul) {
        const extra = [];
        if (user?.role === 'candidato') {
          extra.push({ href: 'painel.html#salvas', label: 'Vagas salvas', icon: 'fa-bookmark' });
          extra.push({ href: 'painel.html#conta', label: 'Meus dados', icon: 'fa-user' });
        } else if (!user) {
          extra.push({ href: 'login.html', label: 'Entrar', icon: 'fa-right-to-bracket' });
        }

        const all = [...items, ...extra];
        ul.innerHTML = all
          .map(
            (item) =>
              `<li><a href="${item.href}" class="${this.isLinkActive(item.href) ? 'active' : ''}" data-close-menu><i class="fa-solid ${item.icon}"></i> ${this.esc(item.label)}</a></li>`
          )
          .join('');
      }

      let footer = aside.querySelector('.menu-drawer-footer');
      if (!footer) {
        footer = document.createElement('div');
        footer.className = 'menu-drawer-footer';
        aside.appendChild(footer);
      }

      if (!user) {
        footer.innerHTML = `
          <a href="login.html" class="btn btn-accent">Entrar ou criar conta</a>
          <a href="login.html?tab=cadastro&role=empresa" class="btn btn-outline-light" style="margin-top:8px;">Sou empresa</a>
        `;
      } else {
        footer.innerHTML = `
          <div class="drawer-user-meta">
            <strong>${this.esc(user.nome)}</strong>
            <span>${this.esc(ROLE_LABEL[user.role] || '')}</span>
          </div>
          <button type="button" class="btn btn-accent" id="drawerLogoutBtn">
            <i class="fa-solid fa-arrow-right-from-bracket"></i> Sair da conta
          </button>
        `;
        footer.querySelector('#drawerLogoutBtn')?.addEventListener('click', () => {
          this.service.sair();
          location.href = 'index.html';
        });
      }
    }

    renderFooter(user) {
      const cols = document.querySelectorAll('.footer-col');
      if (cols.length < 2) return;

      const col1 = cols[0];
      const col2 = cols[1];

      if (user?.role === 'empresa') {
        col1.innerHTML = `
          <h3>Portal da empresa</h3>
          <ul>
            <li><a href="index.html">Início</a></li>
            <li><a href="painel.html#vagas">Minhas vagas</a></li>
            <li><a href="painel.html#candidatos">Candidatos</a></li>
            <li><a href="painel.html#publicar">Publicar vaga</a></li>
          </ul>
        `;
        col2.innerHTML = `
          <h3>Conta</h3>
          <ul>
            <li><a href="painel.html#conta">Dados da empresa</a></li>
            <li><a href="sobre.html">Sobre o WorkIN</a></li>
          </ul>
        `;
        return;
      }

      if (user?.role === 'admin') {
        col1.innerHTML = `
          <h3>Administração</h3>
          <ul>
            <li><a href="index.html">Início</a></li>
            <li><a href="painel.html#geral">Visão geral</a></li>
            <li><a href="painel.html#usuarios">Usuários</a></li>
            <li><a href="painel.html#moderacao">Moderar vagas</a></li>
          </ul>
        `;
        col2.innerHTML = `
          <h3>Plataforma</h3>
          <ul>
            <li><a href="painel.html#empresas">Empresas</a></li>
            <li><a href="sobre.html">Sobre o WorkIN</a></li>
          </ul>
        `;
        return;
      }

      if (user?.role === 'candidato') {
        col1.innerHTML = `
          <h3>Navegação</h3>
          <ul>
            <li><a href="index.html">Início</a></li>
            <li><a href="vagas.html">Vagas abertas</a></li>
            <li><a href="sobre.html">Sobre o WorkIN</a></li>
          </ul>
        `;
        col2.innerHTML = `
          <h3>Sua conta</h3>
          <ul>
            <li><a href="painel.html#candidaturas">Minhas candidaturas</a></li>
            <li><a href="painel.html#salvas">Vagas salvas</a></li>
            <li><a href="painel.html#conta">Meus dados</a></li>
          </ul>
        `;
        return;
      }

      col1.innerHTML = `
        <h3>Candidatos</h3>
        <ul>
          <li><a href="index.html">Início</a></li>
          <li><a href="vagas.html">Vagas abertas</a></li>
          <li><a href="login.html">Entrar ou cadastrar</a></li>
          <li><a href="sobre.html">Sobre o WorkIN</a></li>
        </ul>
      `;
      col2.innerHTML = `
        <h3>Empresas</h3>
        <ul>
          <li><a href="login.html?tab=cadastro&role=empresa">Cadastrar empresa</a></li>
          <li><a href="login.html">Acessar área da empresa</a></li>
          <li><a href="sobre.html">Como funciona</a></li>
        </ul>
      `;
    }

    esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  }

  const nav = new NavSessionController();
  global.WorkIN.navSession = nav;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => nav.render());
  else nav.render();

  global.addEventListener('hashchange', () => nav.render());
  global.addEventListener('storage', (e) => {
    if (e.key === 'workin_session_user' || e.key === 'workin_users_mock') nav.render();
  });
})(window);
