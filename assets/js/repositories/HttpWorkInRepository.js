/**
 * WorkIN - HttpWorkInRepository
 * Implementacao REST do repositorio com a mesma interface assincrona de WorkInRepository.
 * Ativada automaticamente quando WorkIN.CONFIG.USE_MOCK === false.
 * Back-end alvo: Node.js + Express + Firebase / Cloud Firestore.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};
  const { Vaga, Empresa, Setor } = global.WorkIN.Models;

  class HttpWorkInRepository {
    constructor(api = global.WorkIN.apiClient) {
      this.api = api;
      this.isHttp = true;
    }

    /* ---------- Catalogos ---------- */
    async getSetores() {
      const list = await this.api.get('/setores');
      return (Array.isArray(list) ? list : []).map((s) => new Setor(s));
    }

    async getEmpresas() {
      const list = await this.api.get('/empresas');
      return (Array.isArray(list) ? list : []).map((e) => new Empresa(e));
    }

    async getEmpresaById(id) {
      const data = await this.api.get(`/empresas/${encodeURIComponent(id)}`);
      return data ? new Empresa(data) : null;
    }

    async getPerfilEmpresa(empresaId) {
      return this.api.get(`/empresas/${encodeURIComponent(empresaId)}/perfil`);
    }

    async getEquipe() {
      return this.api.get('/equipe');
    }

    /* ---------- Vagas ---------- */
    async getTodasVagas() {
      const list = await this.api.get('/vagas', { incluirTodas: '1' });
      return (Array.isArray(list) ? list : []).map((v) => new Vaga(v));
    }

    async getVagas(params = null) {
      const list = await this.api.get('/vagas', params);
      return (Array.isArray(list) ? list : []).map((v) => new Vaga(v));
    }

    async getVagasDestaque() {
      const list = await this.api.get('/vagas/destaque');
      return (Array.isArray(list) ? list : []).map((v) => new Vaga(v));
    }

    async getVagaById(id) {
      const data = await this.api.get(`/vagas/${encodeURIComponent(id)}`);
      return data ? new Vaga(data) : null;
    }

    async createVaga(data) {
      const created = await this.api.post('/vagas', data);
      return new Vaga(created);
    }

    async updateVaga(id, patch) {
      const updated = await this.api.put(`/vagas/${encodeURIComponent(id)}`, patch);
      return new Vaga(updated);
    }

    async setVagaStatus(id, status) {
      return this.api.patch(`/vagas/${encodeURIComponent(id)}/status`, { status });
    }

    /* ---------- Candidaturas e Favoritos ---------- */
    async getCandidaturasLocal(userId = null, email = null) {
      return this.api.get('/candidaturas', { userId, email });
    }

    async saveCandidaturaLocal(candidatura) {
      return this.api.post('/candidaturas', candidatura);
    }

    async updateCandidaturaStatus(id, status) {
      return this.api.patch(`/candidaturas/${encodeURIComponent(id)}/status`, { status });
    }

    async getFavoritos(userId = null) {
      const res = await this.api.get('/favoritos', { userId });
      return Array.isArray(res) ? res : [];
    }

    async toggleFavorito(vagaId) {
      const res = await this.api.post(`/favoritos/${encodeURIComponent(vagaId)}/toggle`);
      return Array.isArray(res) ? res : [];
    }

    /* ---------- Candidatos em Destaque (Empresa) ---------- */
    async getCandidatosDestaque(empresaId) {
      const res = await this.api.get(`/empresas/${encodeURIComponent(empresaId)}/destaques`);
      return Array.isArray(res) ? res : [];
    }

    async toggleCandidatoDestaque(candId, empresaId) {
      const res = await this.api.post(`/empresas/${encodeURIComponent(empresaId)}/destaques/${encodeURIComponent(candId)}/toggle`);
      return Array.isArray(res) ? res : [];
    }

    /* ---------- Usuarios, Foto e Autenticacao ---------- */
    async listUsersSafe() {
      return this.api.get('/usuarios');
    }

    async findUserByEmail(email) {
      return this.api.get('/usuarios/buscar', { email });
    }

    async createUser(userObj) {
      return this.api.post('/usuarios', userObj);
    }

    async updateUser(email, patch) {
      const updated = await this.api.patch('/usuarios/perfil', { email, ...patch });
      const sess = this.getSessionUser();
      if (sess && sess.email?.toLowerCase() === String(email).toLowerCase() && updated) {
        const useLocal = Boolean(localStorage.getItem('workin_session_user'));
        this.setSessionUser(updated, useLocal);
      }
      return updated;
    }

    async getFotoPerfil() {
      return this.getSessionUser()?.fotoUrl || '';
    }

    async setFotoPerfil(email, dataUrl) {
      const res = await this.api.put('/usuarios/foto', { email, fotoUrl: dataUrl });
      const sess = this.getSessionUser();
      if (sess) {
        const useLocal = Boolean(localStorage.getItem('workin_session_user'));
        this.setSessionUser({ ...sess, fotoUrl: res?.fotoUrl || dataUrl || '' }, useLocal);
      }
      return res?.fotoUrl || dataUrl || '';
    }

   async login(credentials) {
  if (!global.WorkIN.firebaseAuth) {
    throw new Error('O serviço de autenticação Firebase não foi carregado.');
  }

  const lembrar = credentials.remember !== false;

  // Autentica o usuário no Firebase
  await global.WorkIN.firebaseAuth.login(
    credentials.email,
    credentials.password
  );

  // Obtém o token de autenticação
  const token = await global.WorkIN.firebaseAuth.obterToken();

  // Guarda o token para as requisições à API
  this.api.setToken(token, lembrar);

  try {
    // Busca o perfil do usuário autenticado no backend
    const resposta = await this.api.get('/usuarios/me');

    const usuario = resposta.usuario || resposta;

    const user = {
      ...usuario,
      id: usuario.id || usuario.uid,
      uid: usuario.uid || usuario.id,
      role: usuario.tipo === 'administrador'
        ? 'admin'
        : usuario.tipo
    };

    this.setSessionUser(user, lembrar);

    return {
      user,
      requires2FA: false,
      requiresVerification: false
    };

  } catch (erro) {
    this.api.clearSession();
    await global.WorkIN.firebaseAuth.logout();
    throw erro;
  }
}

   async register(payload) {
  if (!global.WorkIN.firebaseAuth) {
    throw new Error('O serviço de autenticação Firebase não foi carregado.');
  }

  const dadosCadastro = {
    nome: payload.nome,
    email: payload.email,
    senha: payload.password,
    tipo: payload.role
  };

  // Cria a conta no backend
  await this.api.post('/usuarios', dadosCadastro);

  // Autentica a nova conta no Firebase
  await global.WorkIN.firebaseAuth.login(
    payload.email,
    payload.password
  );

  const token = await global.WorkIN.firebaseAuth.obterToken();

  // Guarda o token para acessar a API
  this.api.setToken(token, true);

  try {
    // Busca o perfil criado
    const resposta = await this.api.get('/usuarios/me');
    const usuario = resposta.usuario || resposta;

    const user = {
      ...usuario,
      id: usuario.id || usuario.uid,
      uid: usuario.uid || usuario.id,
      role: usuario.tipo === 'administrador'
        ? 'admin'
        : usuario.tipo
    };

    this.setSessionUser(user, true);

    return {
      user,
      requiresVerification: false,
      requires2FA: false
    };

  } catch (erro) {
    this.api.clearSession();
    await global.WorkIN.firebaseAuth.logout();
    throw erro;
  }
}

    async verifyCode(mode, email, code, novaSenha = '') {
      const res = await this.api.post('/auth/verificar-codigo', { mode, email, code, novaSenha });
      if (res?.token) this.api.setToken(res.token, true);
      if (res?.user) this.setSessionUser(res.user, true);
      return res;
    }

    async requestPasswordReset(email) {
      return this.api.post('/auth/recuperar-senha', { email });
    }

    /* ---------- Sessao local (cache sincrono para navbar/guardas) ---------- */
    setSessionUser(user, remember = true) {
      sessionStorage.removeItem('workin_session_user');
      localStorage.removeItem('workin_session_user');
      if (!user) {
        this.api.clearSession();
        return;
      }
      const { password, ...safe } = user;
      const store = remember ? localStorage : sessionStorage;
      store.setItem('workin_session_user', JSON.stringify(safe));
    }

    getSessionUser() {
      try {
        const raw = sessionStorage.getItem('workin_session_user') || localStorage.getItem('workin_session_user');
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }
  }

  global.WorkIN.HttpWorkInRepository = HttpWorkInRepository;

  // Seleciona automaticamente o repositorio HTTP quando CONFIG.USE_MOCK === false
  if (global.WorkIN.CONFIG && global.WorkIN.CONFIG.USE_MOCK === false) {
    global.WorkIN.repository = new HttpWorkInRepository();
  }
})(window);
