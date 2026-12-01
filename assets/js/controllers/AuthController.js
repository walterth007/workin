/**
 * WorkIN - AuthController (Login, Cadastro por Cargo, 2FA/Token 6 digitos e Recuperacao de Senha)
 * Opera com async/await sobre WorkInService (mock local ou API REST Node.js/Express + Firebase/Firestore).
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  class AuthController {
    constructor(service = global.WorkIN.service, chrome = global.WorkIN.chrome) {
      this.service = service;
      this.chrome = chrome;
      this.selectedRole = 'candidato';
      this.pendingEmail = '';
      this.pendingToken = '';
      this.pendingMode = 'verify'; // 'verify' | '2fa' | 'reset'
    }

    init() {
      this.chrome.bindChrome();
      this.applyDemoModeVisibility();
      this.bindEvents();
      this.renderSessionState();
      this.applyUrlPreset();
    }

    isDemoMode() {
      return !global.WorkIN.CONFIG || global.WorkIN.CONFIG.DEMO_MODE !== false;
    }

    applyDemoModeVisibility() {
      const showDemo = this.isDemoMode();
      document.querySelectorAll('.demo-box, .token-demo-banner').forEach((el) => {
        el.style.display = showDemo ? '' : 'none';
      });
    }

    applyUrlPreset() {
      if (this.service.obterUsuarioLogado()) return;
      const params = new URLSearchParams(location.search);
      const tab = params.get('tab');
      const role = params.get('role');
      if (tab === 'cadastro') {
        this.showPanel('panelCadastro');
      }
      if (role === 'empresa' || role === 'candidato') {
        this.selectedRole = role;
        document.querySelectorAll('.role-option').forEach((opt) => {
          opt.classList.toggle('selected', opt.getAttribute('data-role') === role);
        });
      }
    }

    /* ==================== PAINEIS ==================== */
    showPanel(panelId) {
      document.querySelectorAll('.auth-panel').forEach((p) => p.classList.remove('active'));
      document.getElementById(panelId)?.classList.add('active');

      const tabs = document.getElementById('authTabs');
      if (tabs) {
        const showTabs = panelId === 'panelLogin' || panelId === 'panelCadastro';
        tabs.style.display = showTabs ? 'grid' : 'none';
      }

      document.querySelectorAll('.auth-tab').forEach((t) => {
        t.classList.toggle('active', t.getAttribute('data-tab-target') === panelId);
      });
    }

    getNextUrl() {
      const next = new URLSearchParams(location.search).get('next') || '';
      return /^[a-z0-9_-]+\.html(\?[^#]*)?$/i.test(next) ? next : '';
    }

    afterLogin(user) {
      global.WorkIN.navSession?.render();
      let destino = this.getNextUrl();
      if (user.role === 'empresa') {
        destino = destino && !/^vagas\.html/i.test(destino) ? destino : 'painel.html#inicio';
      } else if (user.role === 'admin') {
        destino = destino && !/^vagas\.html/i.test(destino) ? destino : 'painel.html#geral';
      } else {
        destino = destino || 'painel.html';
      }
      this.chrome.showToast(`Bem-vindo(a), ${user.nome}.`);
      setTimeout(() => (location.href = destino), 520);
    }

    renderSessionState() {
      global.WorkIN.navSession?.render();
      const user = this.service.obterUsuarioLogado();
      if (!user) {
        this.showPanel('panelLogin');
        return;
      }

      const initials = (user.nome || 'WI')
        .replace(/\(.*?\)/g, '')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0].toUpperCase())
        .join('');
      const roleLabel = { empresa: 'Empresa', admin: 'Administrador', candidato: 'Candidato' }[user.role] || 'Candidato';
      const painelTxt = { empresa: 'Painel da empresa', admin: 'Painel administrativo', candidato: 'Minhas candidaturas' }[user.role];
      const foto = this.chrome.safeAvatarUrl(user.fotoUrl);

      const container = document.getElementById('panelProfile');
      if (container) {
        container.innerHTML = `
          <div class="profile-card-box">
            <div class="profile-header-box">
              <div class="profile-avatar ${foto ? 'has-photo' : ''}">
                ${foto ? `<img src="${this.chrome.escAttr(foto)}" alt="${this.chrome.escAttr(user.nome)}">` : this.chrome.esc(initials)}
              </div>
              <div>
                <span class="badge-contrato" style="margin-bottom:4px;"><i class="fa-solid fa-circle-check"></i> Você já está conectado • ${this.chrome.esc(roleLabel)}</span>
                <h2 style="font-size:1.3rem;margin-bottom:2px;">${this.chrome.esc(user.nome)}</h2>
                <p style="font-size:0.84rem;color:var(--text-secondary);">${this.chrome.esc(user.email)} • ${this.chrome.esc(user.cidade || 'Matão, SP')}</p>
              </div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <a href="painel.html" class="btn btn-primary" style="flex:1;">
                <i class="fa-solid fa-gauge"></i> ${painelTxt}
              </a>
              <button type="button" class="btn btn-outline" id="btnLogout">
                <i class="fa-solid fa-arrow-right-from-bracket"></i> Sair da conta
              </button>
            </div>
          </div>
        `;

        document.getElementById('btnLogout')?.addEventListener('click', () => {
          this.service.sair();
          this.chrome.showToast('Você saiu da conta.');
          document.getElementById('formLogin')?.reset();
          this.renderSessionState();
        });
      }

      this.showPanel('panelProfile');
    }

    /* ==================== EVENTOS ==================== */
    bindEvents() {
      document.querySelectorAll('.auth-tab').forEach((tab) => {
        tab.addEventListener('click', () => this.showPanel(tab.getAttribute('data-tab-target')));
      });

      document.querySelectorAll('.role-option').forEach((opt) => {
        opt.addEventListener('click', () => {
          document.querySelectorAll('.role-option').forEach((o) => o.classList.remove('selected'));
          opt.classList.add('selected');
          this.selectedRole = opt.getAttribute('data-role');
        });
      });

      document.querySelectorAll('[data-toggle-pwd]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const input = document.getElementById(btn.getAttribute('data-toggle-pwd'));
          const icon = btn.querySelector('i');
          if (!input || !icon) return;
          const isPwd = input.type === 'password';
          input.type = isPwd ? 'text' : 'password';
          icon.className = isPwd ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
        });
      });

      document.getElementById('cadSenha')?.addEventListener('input', (e) => this.updatePasswordStrength(e.target.value));

      if (this.isDemoMode()) {
        document.getElementById('btnFillDemoCand')?.addEventListener('click', () => {
          document.getElementById('loginEmail').value = 'candidato@workin.com.br';
          document.getElementById('loginSenha').value = '123456';
        });
        document.getElementById('btnFillDemoEmp')?.addEventListener('click', () => {
          document.getElementById('loginEmail').value = 'empresa@workin.com.br';
          document.getElementById('loginSenha').value = '123456';
        });
        document.getElementById('btnFillDemoAdmin')?.addEventListener('click', () => {
          document.getElementById('loginEmail').value = 'admin@workin.com.br';
          document.getElementById('loginSenha').value = '123456';
        });
      }

      document.getElementById('btnGoReset')?.addEventListener('click', () => this.showPanel('panelReset'));
      document.querySelectorAll('[data-back-login]').forEach((b) =>
        b.addEventListener('click', () => this.showPanel('panelLogin'))
      );

      // Submit Login
      document.getElementById('formLogin')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fb = document.getElementById('loginFeedback');
        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        this.chrome.setButtonLoading(submitBtn, true, 'Entrando...');
        try {
          const res = await this.service.autenticar({
            email: document.getElementById('loginEmail')?.value,
            password: document.getElementById('loginSenha')?.value,
            remember: document.getElementById('loginRemember')?.checked
          });
          if (fb) fb.textContent = '';
          if (res.requiresVerification) {
            this.openTokenStep({
              mode: 'verify',
              email: res.user.email,
              token: res.token || '',
              title: 'Confirme seu e-mail',
              subtitle: `Sua conta ainda não foi confirmada. Digite o código de 6 dígitos enviado para ${res.user.email}.`
            });
          } else if (res.requires2FA) {
            this.openTokenStep({
              mode: '2fa',
              email: res.user.email,
              token: res.token || '',
              title: 'Autenticação em Dois Fatores (2FA)',
              subtitle: `Enviamos um código de segurança de 6 dígitos para ${res.user.email}.`
            });
          } else {
            this.afterLogin(res.user);
          }
        } catch (err) {
          if (fb) {
            fb.className = 'form-feedback error';
            fb.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${this.chrome.esc(err.message)}`;
          }
        } finally {
          this.chrome.setButtonLoading(submitBtn, false);
        }
      });

      // Submit Cadastro
      document.getElementById('formCadastro')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fb = document.getElementById('cadFeedback');
        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        this.chrome.setButtonLoading(submitBtn, true, 'Criando conta...');
        try {
          const res = await this.service.cadastrarConta({
            nome: document.getElementById('cadNome')?.value,
            email: document.getElementById('cadEmail')?.value,
            telefone: document.getElementById('cadTelefone')?.value,
            cidade: document.getElementById('cadCidade')?.value,
            password: document.getElementById('cadSenha')?.value,
            confirmPassword: document.getElementById('cadConfirmar')?.value,
            role: this.selectedRole
          });
                    if (fb) fb.textContent = '';

          if (this.service.repository.isHttp) {
            this.afterLogin(res.user);
          } else {
            this.openTokenStep({
              mode: 'verify',
              email: res.user.email,
              token: res.token || '',
              title: 'Validação de Primeiro Acesso',
              subtitle: `Confirme seu cadastro inserindo o código de 6 dígitos enviado para ${res.user.email}.`
            });
          }
        } catch (err) {
          if (fb) {
            fb.className = 'form-feedback error';
            fb.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${this.chrome.esc(err.message)}`;
          }
        } finally {
          this.chrome.setButtonLoading(submitBtn, false);
        }
      });

      // Submit Recuperar Senha
      document.getElementById('formReset')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fb = document.getElementById('resetFeedback');
        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        this.chrome.setButtonLoading(submitBtn, true, 'Enviando...');
        try {
          const { email, token } = await this.service.solicitarRecuperacao(document.getElementById('resetEmail')?.value);
          if (fb) fb.textContent = '';
          this.openTokenStep({
            mode: 'reset',
            email,
            token: token || '',
            title: 'Recuperação de Senha por Token',
            subtitle: `Insira o código de 6 dígitos enviado para ${email} e defina sua nova senha.`
          });
        } catch (err) {
          if (fb) {
            fb.className = 'form-feedback error';
            fb.textContent = err.message;
          }
        } finally {
          this.chrome.setButtonLoading(submitBtn, false);
        }
      });

      // Auto-advance, colar codigo e validacao instantanea no 6o digito
      const digits = Array.from(document.querySelectorAll('.token-digit'));
      const tokenForm = document.getElementById('formToken');

      const tryAutoValidate = () => {
        const code = digits.map((d) => d.value).join('');
        if (code.length !== digits.length) return;
        if (this.pendingMode === 'reset') {
          if (this.pendingToken && code !== this.pendingToken) {
            this.tokenFail('Código inválido. Confira o código recebido.');
            return;
          }
          this.tokenMark('ok');
          const fb = document.getElementById('tokenFeedback');
          if (fb) {
            fb.className = 'form-feedback success';
            fb.innerHTML = '<i class="fa-solid fa-circle-check"></i> Código confirmado. Agora defina a nova senha.';
          }
          document.getElementById('resetNovaSenha')?.focus();
          return;
        }
        tokenForm?.requestSubmit();
      };

      digits.forEach((inp, idx) => {
        inp.addEventListener('input', () => {
          const raw = inp.value.replace(/\D/g, '');
          if (raw.length > 1) {
            raw
              .slice(0, digits.length - idx)
              .split('')
              .forEach((ch, i) => (digits[idx + i].value = ch));
            const next = Math.min(idx + raw.length, digits.length - 1);
            digits[next].focus();
          } else {
            inp.value = raw;
            if (raw && idx < digits.length - 1) digits[idx + 1].focus();
          }
          this.tokenMark('');
          tryAutoValidate();
        });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Backspace' && !inp.value && idx > 0) digits[idx - 1].focus();
          if (e.key === 'ArrowLeft' && idx > 0) digits[idx - 1].focus();
          if (e.key === 'ArrowRight' && idx < digits.length - 1) digits[idx + 1].focus();
        });
        inp.addEventListener('paste', (e) => {
          const txt = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
          if (!txt) return;
          e.preventDefault();
          txt
            .slice(0, digits.length)
            .split('')
            .forEach((ch, i) => (digits[i].value = ch));
          digits[Math.min(txt.length, digits.length) - 1].focus();
          this.tokenMark('');
          tryAutoValidate();
        });
        inp.addEventListener('focus', () => inp.select());
      });

      // Submit Token
      tokenForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (this._tokenBusy) return;
        const code = digits.map((d) => d.value).join('');
        const fb = document.getElementById('tokenFeedback');
        const submitBtn = tokenForm.querySelector('button[type="submit"]');
        if (code.length < digits.length) {
          this.tokenFail('Digite os 6 dígitos do código.', false);
          return;
        }
        if (this.pendingToken && code !== this.pendingToken) {
          this.tokenFail('Código inválido. Confira o código recebido.');
          return;
        }

        if (this.pendingMode === 'reset') {
          const novaSenha = document.getElementById('resetNovaSenha')?.value || '';
          const confirmarSenha = document.getElementById('resetConfirmarSenha')?.value || '';
          this.chrome.setButtonLoading(submitBtn, true, 'Salvando...');
          try {
            await this.service.redefinirSenha(this.pendingEmail, novaSenha, confirmarSenha, code);
            this.tokenMark('ok');
            this.chrome.showToast('Senha redefinida com sucesso! Faça login.');
            this.showPanel('panelLogin');
          } catch (err) {
            if (fb) {
              fb.className = 'form-feedback error';
              fb.textContent = err.message;
            }
          } finally {
            this.chrome.setButtonLoading(submitBtn, false);
          }
          return;
        }

        this._tokenBusy = true;
        this.chrome.setButtonLoading(submitBtn, true, 'Validando...');
        try {
          const user =
            this.pendingMode === '2fa'
              ? await this.service.concluirLogin(this.pendingEmail, code)
              : await this.service.confirmarVerificacao(this.pendingEmail, code);
          this.tokenMark('ok');
          if (fb) {
            fb.className = 'form-feedback success';
            fb.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Código confirmado. Entrando com segurança...';
          }
          this.afterLogin(user);
        } catch (err) {
          this._tokenBusy = false;
          this.tokenFail(err.message || 'Não foi possível validar o código.');
        } finally {
          this.chrome.setButtonLoading(submitBtn, false);
        }
      });
    }

    tokenMark(state) {
      const row = document.querySelector('.token-row');
      if (!row) return;
      row.classList.remove('is-ok', 'is-error');
      if (state === 'ok') row.classList.add('is-ok');
      if (state === 'error') {
        void row.offsetWidth;
        row.classList.add('is-error');
      }
    }

    tokenFail(msg, clear = true) {
      const fb = document.getElementById('tokenFeedback');
      if (fb) {
        fb.className = 'form-feedback error';
        fb.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${this.chrome.esc(msg)}`;
      }
      this.tokenMark('error');
      if (!clear) return;
      clearTimeout(this._tokenClearT);
      this._tokenClearT = setTimeout(() => {
        const digits = Array.from(document.querySelectorAll('.token-digit'));
        digits.forEach((d) => (d.value = ''));
        digits[0]?.focus();
      }, 650);
    }

    openTokenStep({ mode, email, token, title, subtitle }) {
      this.pendingMode = mode;
      this.pendingEmail = email;
      this.pendingToken = token;

      document.getElementById('tokenTitle').textContent = title;
      document.getElementById('tokenSub').textContent = subtitle;
      const codeEl = document.getElementById('tokenDemoCode');
      if (codeEl) codeEl.textContent = token;
      const banner = document.querySelector('.token-demo-banner');
      if (banner) banner.style.display = this.isDemoMode() && token ? '' : 'none';

      const resetNewBox = document.getElementById('resetNewPwdBox');
      if (resetNewBox) {
        resetNewBox.style.display = mode === 'reset' ? 'block' : 'none';
        const n1 = document.getElementById('resetNovaSenha');
        const n2 = document.getElementById('resetConfirmarSenha');
        if (n1) n1.value = '';
        if (n2) n2.value = '';
      }

      document.querySelectorAll('.token-digit').forEach((d) => (d.value = ''));
      const fb = document.getElementById('tokenFeedback');
      if (fb) {
        fb.className = 'form-feedback';
        fb.textContent = '';
      }
      this._tokenBusy = false;
      this.tokenMark('');

      this.showPanel('panelToken');
      document.querySelector('.token-digit')?.focus();
    }

    updatePasswordStrength(pwd) {
      const fill = document.getElementById('pwdBarFill');
      const label = document.getElementById('pwdLabel');
      if (!fill || !label) return;
      let score = 0;
      if (pwd.length >= 6) score++;
      if (pwd.length >= 10) score++;
      if (/[A-Z]/.test(pwd) && /[0-9]/.test(pwd)) score++;
      if (/[^A-Za-z0-9]/.test(pwd)) score++;

      const states = [
        { w: '0%', c: '#CBD5E1', t: 'Mín. 6 caracteres' },
        { w: '28%', c: '#DC2626', t: 'Fraca' },
        { w: '55%', c: '#D97706', t: 'Média' },
        { w: '80%', c: '#2563EB', t: 'Boa' },
        { w: '100%', c: '#0F9D58', t: 'Forte' }
      ];
      const st = states[score];
      fill.style.width = st.w;
      fill.style.background = st.c;
      label.textContent = st.t;
      label.style.color = st.c;
    }
  }

  const controller = new AuthController();
  global.WorkIN.authController = controller;
  document.addEventListener('DOMContentLoaded', () => controller.init());
})(window);
