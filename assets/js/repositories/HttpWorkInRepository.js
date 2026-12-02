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
  this.catalogoLocal = global.WorkIN.WorkInRepository
    ? new global.WorkIN.WorkInRepository()
    : null;
}

    /* ---------- Catalogos ---------- */
async getSetores() {
  if (!this.catalogoLocal) return [];
  return this.catalogoLocal.getSetores();
}

   async getEmpresas() {
  const list = await this.api.get('/empresas');
  return (Array.isArray(list) ? list : []).map((e) => new Empresa(e));
}

async getEmpresaById(id) {
  try {
    const data = await this.api.get(
      `/empresas/${encodeURIComponent(id)}`
    );

    return data ? new Empresa(data) : null;
  } catch (error) {
    if (error.message?.includes('404') && this.catalogoLocal) {
      return this.catalogoLocal.getEmpresaById(id);
    }

    throw error;
  }
}

async getPerfilEmpresa(empresaId) {
  return this.getEmpresaById(empresaId);
}

/* ---------- Perfil do Candidato ---------- */

async getMeuPerfilCandidato() {
  return this.api.get('/perfis-candidatos/meu-perfil');
}

async createPerfilCandidato(data) {
  return this.api.post('/perfis-candidatos', data);
}

async updateMeuPerfilCandidato(data) {
  return this.api.put('/perfis-candidatos/meu-perfil', data);
}

async deleteMeuPerfilCandidato() {
  return this.api.delete('/perfis-candidatos/meu-perfil');
}
 async getEquipe() {
  if (!this.catalogoLocal) return [];

  return this.catalogoLocal.getEquipe();
}

    /* ---------- Vagas ---------- */
async getTodasVagas() {
  const usuario = this.getSessionUser();

  let endpoint = '/vagas';

  if (usuario?.role === 'empresa') {
    endpoint = '/vagas/minhas-vagas';
  } else if (usuario?.role === 'admin') {
    endpoint = '/vagas/todas';
  }

  const list = await this.api.get(endpoint);
  return (Array.isArray(list) ? list : []).map((v) => new Vaga(v));
}
   async getVagas(params = null) {
  const list = await this.api.get('/vagas', params);

  if (Array.isArray(list) && list.length > 0) {
    return list.map((v) => new Vaga(v));
  }

  if (!params && this.catalogoLocal) {
    return this.catalogoLocal.getVagas();
  }

  return [];
}

  async getVagasDestaque() {
  return this.getVagas();
}

   async getVagaById(id) {
    try {
        const data = await this.api.get(
            `/vagas/${encodeURIComponent(id)}`
        );

        return data ? new Vaga(data) : null;

    } catch (error) {
        if (error.message?.includes('404') && this.catalogoLocal) {
            return this.catalogoLocal.getVagaById(id);
        }

        throw error;
    }
}

   async createVaga(data) {
  const resposta = await this.api.post('/vagas', data);
  return new Vaga(resposta.vaga || resposta);
}

  async updateVaga(id, patch) {
  const resposta = await this.api.put(
    `/vagas/${encodeURIComponent(id)}`,
    patch
  );
  return new Vaga(resposta.vaga || resposta);
}

   async setVagaStatus(id, status) {
  const rotas = {
    aberta: 'publicar',
    publicada: 'publicar',
    pausada: 'pausar',
    encerrada: 'encerrar'
  };

  const acao = rotas[String(status).toLowerCase()];

  if (!acao) {
    throw new Error(`Status de vaga não suportado: ${status}`);
  }

  const resposta = await this.api.patch(
    `/vagas/${encodeURIComponent(id)}/${acao}`
  );

  return resposta.vaga || resposta;
}
    /* ---------- Candidaturas e Favoritos ---------- */
 async getCandidaturasLocal() {
    const usuario = this.getSessionUser();

    if (!usuario) return [];

    if (usuario.role === 'candidato') {
        const locais = await this.catalogoLocal.getCandidaturasLocal(
            usuario.uid || usuario.id,
            usuario.email
        );

         const resposta = await this.api.get('/candidaturas/minhas-candidaturas');
        const remotas = Array.isArray(resposta) ? resposta : [];

        return [...locais, ...remotas]; }

    if (usuario.role === 'admin') {
        const resposta = await this.api.get('/candidaturas/todas');
        return Array.isArray(resposta) ? resposta : [];
    }

    if (usuario.role === 'empresa') {
        const vagas = await this.api.get('/vagas/minhas-vagas');

        if (!Array.isArray(vagas)) return [];

        const resultados = await Promise.all(
            vagas.map(vaga =>
                this.api.get(`/candidaturas/vaga/${encodeURIComponent(vaga.id)}`)
            )
        );

        return resultados.flatMap(item =>
            Array.isArray(item) ? item : []
        );
    }

    return [];
}

async saveCandidaturaLocal(candidatura) {
    const vagaDemo = this.catalogoLocal
        ? await this.catalogoLocal.getVagaById(candidatura.vagaId)
        : null;

    if (vagaDemo) {
        const usuario = this.getSessionUser();

        return this.catalogoLocal.saveCandidaturaLocal({
            ...candidatura,
            userId: usuario?.uid || usuario?.id,
            email: usuario?.email || '',
            nome: usuario?.nome || usuario?.displayName || '',
            vagaTitulo: vagaDemo.titulo,
            empresaNome: vagaDemo.empresaNome,
            status: 'Enviada',
            enviadoEm: new Date().toISOString()
        });
    }

    const resposta = await this.api.post('/candidaturas', {
        vagaId: candidatura.vagaId,
        mensagem: candidatura.mensagem || candidatura.apresentacao || ''
    });

    return resposta.candidatura || resposta;
}

async updateCandidaturaStatus(id, status) {
    const resposta = await this.api.patch(
        `/candidaturas/${encodeURIComponent(id)}/status`,
        { status }
    );

    return resposta.candidatura || resposta;
}

async cancelarCandidatura(id) {
    const resposta = await this.api.patch(
        `/candidaturas/${encodeURIComponent(id)}/cancelar`
    );

    return resposta.candidatura || resposta;
}
    async getFavoritos(userId = null) {
  if (!this.catalogoLocal) return [];
  return this.catalogoLocal.getFavoritos(userId);
}


   async toggleFavorito(vagaId, userId = null) {
  if (!this.catalogoLocal) return [];
  return this.catalogoLocal.toggleFavorito(vagaId, userId);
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
