/**
 * WorkIN - AppChrome (Utilitarios compartilhados de tema, drawer mobile, toast, escape, URLs seguras e modal)
 * Centraliza chrome e helpers usados por todos os controllers sem duplicacao.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  let toastTimer = null;
  let chromeBound = false;

  const AppChrome = {
    esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    escAttr(str) {
      return AppChrome.esc(str);
    },

    /** Aceita assets relativos seguros, https/http ou data:image base64. Bloqueia javascript: e URLs invalidas. */
    safeMediaUrl(url, fallback = 'assets/img/Logo-WorkIN-Aba-Final.svg') {
      const raw = String(url || '').trim();
      if (!raw) return fallback;
      if (/^assets\/[a-zA-Z0-9._\-\/]+$/.test(raw)) return raw;
      if (/^https?:\/\/[^\s"'<>]+$/i.test(raw)) return raw;
      if (/^data:image\/(png|jpe?g|webp|svg\+xml);base64,[a-zA-Z0-9+/=]+$/i.test(raw)) return raw;
      return fallback;
    },

    /** Avatar de usuario: aceita data:image/* (upload local) e URLs https:// / http:// (Firebase Storage / CDN). */
    safeAvatarUrl(url) {
      const raw = String(url || '').trim();
      if (!raw) return '';
      if (/^data:image\/(png|jpe?g|webp);base64,[a-zA-Z0-9+/=]+$/i.test(raw)) return raw;
      if (/^https?:\/\/[^\s"'<>]+$/i.test(raw)) return raw;
      return '';
    },

    /** Link externo informado por usuario (LinkedIn, curriculo, portfolio): aceita apenas http(s). */
    safeExternalUrl(url) {
      const raw = String(url || '').trim();
      if (!raw) return '';
      const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      try {
        const parsed = new URL(normalized);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
      } catch (e) {}
      return '';
    },

    initTheme() {
      const saved = localStorage.getItem('workin-theme') || 'light';
      AppChrome.applyTheme(saved);
    },

    applyTheme(theme) {
      const t = theme === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', t);
      try {
        localStorage.setItem('workin-theme', t);
      } catch (e) {}
      const icon = document.getElementById('themeIcon');
      if (icon) icon.className = t === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    },

    toggleTheme() {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      AppChrome.applyTheme(current === 'dark' ? 'light' : 'dark');
    },

    abrirMenu() {
      document.getElementById('menuLateral')?.classList.add('open');
      document.getElementById('menuBackdrop')?.classList.add('open');
      document.body.style.overflow = 'hidden';
    },

    fecharMenu() {
      document.getElementById('menuLateral')?.classList.remove('open');
      document.getElementById('menuBackdrop')?.classList.remove('open');
      document.body.style.overflow = '';
    },

    /** Vincula tema e drawer mobile com delegacao de eventos (resiste a re-renderizacoes no hashchange). */
    bindChrome() {
      AppChrome.initTheme();
      if (chromeBound) return;
      chromeBound = true;

      document.getElementById('themeToggle')?.addEventListener('click', () => AppChrome.toggleTheme());

      document.addEventListener('click', (e) => {
        if (e.target.closest('[data-open-menu]')) {
          AppChrome.abrirMenu();
          return;
        }
        if (e.target.closest('[data-close-menu]')) {
          AppChrome.fecharMenu();
          return;
        }
        // Qualquer clique em link dentro do drawer fecha o menu lateral automaticamente
        if (e.target.closest('#menuLateral a[href]')) {
          AppChrome.fecharMenu();
        }
      });

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          AppChrome.fecharMenu();
        }
      });
    },

    showToast(msg) {
      const toast = document.getElementById('workinToast');
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
    },

    /** Estado de carregamento em botoes assincronos (evita clique duplo). */
    setButtonLoading(btn, loading, loadingText = 'Aguarde...') {
      if (!btn) return;
      if (loading) {
        if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${AppChrome.esc(loadingText)}`;
      } else {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        if (btn.dataset.origHtml) {
          btn.innerHTML = btn.dataset.origHtml;
          delete btn.dataset.origHtml;
        }
      }
    },

    /** Modal de confirmacao acessivel no padrao WorkIN (substitui confirm() nativo). */
    confirmModal({
      title = 'Confirmar ação',
      message = 'Tem certeza de que deseja continuar?',
      confirmLabel = 'Confirmar',
      cancelLabel = 'Cancelar',
      danger = false
    } = {}) {
      return new Promise((resolve) => {
        const prevFocus = document.activeElement;
        const overlay = document.createElement('div');
        overlay.className = 'wi-modal-backdrop';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'wiModalTitle');
        overlay.setAttribute('aria-describedby', 'wiModalDesc');

        overlay.innerHTML = `
          <div class="wi-modal-card">
            <div class="wi-modal-head">
              <span class="wi-modal-icon ${danger ? 'wi-modal-icon--danger' : ''}">
                <i class="fa-solid ${danger ? 'fa-triangle-exclamation' : 'fa-circle-question'}"></i>
              </span>
              <div>
                <h3 id="wiModalTitle">${AppChrome.esc(title)}</h3>
                <p id="wiModalDesc">${AppChrome.esc(message)}</p>
              </div>
            </div>
            <div class="wi-modal-actions">
              <button type="button" class="btn btn-outline btn-sm" data-wi-cancel>${AppChrome.esc(cancelLabel)}</button>
              <button type="button" class="btn btn-sm ${danger ? 'btn-danger-solid' : 'btn-primary'}" data-wi-confirm>${AppChrome.esc(confirmLabel)}</button>
            </div>
          </div>
        `;

        const cleanup = (result) => {
          document.removeEventListener('keydown', onKeyDown);
          overlay.classList.remove('open');
          setTimeout(() => overlay.remove(), 160);
          if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
          resolve(result);
        };

        const onKeyDown = (e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            cleanup(false);
          }
        };

        overlay.addEventListener('click', (e) => {
          if (e.target === overlay || e.target.closest('[data-wi-cancel]')) cleanup(false);
          else if (e.target.closest('[data-wi-confirm]')) cleanup(true);
        });

        document.addEventListener('keydown', onKeyDown);
        document.body.appendChild(overlay);
        requestAnimationFrame(() => {
          overlay.classList.add('open');
          overlay.querySelector('[data-wi-cancel]')?.focus();
        });
      });
    }
  };

  global.WorkIN.chrome = AppChrome;
})(window);
