/**
 * WorkIN - Service Layer (Regras de negocio, controle de acesso por perfil e assinatura async/await)
 * Desacoplado de banco de dados: opera com WorkInRepository (mock) ou HttpWorkInRepository (API REST Node.js/Express + Firebase/Firestore).
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};
  const {
    SearchFilterDTO,
    CandidaturaQuickDTO,
    CreateUserRequestDTO,
    LoginRequestDTO,
    CreateVagaRequestDTO,
    UpdateProfileDTO
  } = global.WorkIN.DTOs;
  const ROLE_PERMISSIONS = global.WorkIN.ROLE_PERMISSIONS || {};

  class WorkInService {
    constructor(repository = global.WorkIN.repository) {
      this.repository = repository;
      this._remember = true;
    }

    hasPermission(permission, user = this.obterUsuarioLogado()) {
      if (!user) return false;
      const perms = ROLE_PERMISSIONS[user.role] || [];
      return perms.includes(permission);
    }

    verificarAcessoPagina(pageName) {
      const user = this.obterUsuarioLogado();
      if (pageName === 'vagas') {
        if (user?.role === 'empresa') return { allowed: false, redirectTo: 'painel.html#vagas' };
        if (user?.role === 'admin') return { allowed: false, redirectTo: 'painel.html#moderacao' };
      }
      if (pageName === 'painel' && !user) {
        return { allowed: false, redirectTo: 'login.html?next=painel.html' };
      }
      return { allowed: true, redirectTo: null };
    }

    destinoPadraoPorPerfil(user) {
      if (!user) return 'index.html';
      if (user.role === 'empresa') return 'painel.html#inicio';
      if (user.role === 'admin') return 'painel.html#geral';
      return 'painel.html';
    }

    async listarSetores() {
      const [setores, vagasAbertas] = await Promise.all([
        this.repository.getSetores(),
        this.repository.getVagas()
      ]);
      return setores.map((s) => {
        const key = this._normalize(s.nome).split(' ')[0];
        const count = vagasAbertas.filter(
          (v) => this._normalize(v.area).includes(key) || this._normalize(v.setorQuery).includes(key)
        ).length;
        return { ...s, vagas: count };
      });
    }

    async listarEquipe() {
      return this.repository.getEquipe();
    }

    async listarEmpresas(filtroSetor = '') {
      const empresas = await this.repository.getEmpresas();
      if (!filtroSetor || filtroSetor === 'Todos') return empresas;
      return empresas.filter((e) => e.setor.toLowerCase().includes(filtroSetor.toLowerCase()));
    }

    async listarEmpresasComResumo() {
      const [todas, candidaturas, empresas] = await Promise.all([
        this.repository.getTodasVagas(),
        this.repository.getCandidaturasLocal(),
        this.repository.getEmpresas()
      ]);
      const todasVagas = todas.filter((v) => v.status !== 'removida');
      return empresas.map((emp) => {
        const vagasEmp = todasVagas.filter((v) => v.empresaId === emp.id);
        const abertas = vagasEmp.filter((v) => v.status === 'aberta').length;
        const vagaIds = vagasEmp.map((v) => v.id);
        const totalCandidatos = candidaturas.filter((c) => vagaIds.includes(c.vagaId)).length;
        return { ...emp, vagasAbertas: abertas, totalVagas: vagasEmp.length, totalCandidatos };
      });
    }

    _extrairMaiorSalario(str) {
      const matches = String(str || '').match(/\d[\d.]*/g);
      if (!matches) return 0;
      const nums = matches
        .map((m) => Number(m.replace(/\./g, '')))
        .filter((n) => Number.isFinite(n));
      return nums.length ? Math.max(...nums) : 0;
    }

    async buscarVagas(rawFilter = {}, { apenasDestaque = false } = {}) {
      const dto = new SearchFilterDTO(rawFilter).validate();
      const { termo, area, modalidade, contrato, ordenacao, apenasSalvas } = dto.toPlainObject();
      let vagas = apenasDestaque ? await this.repository.getVagasDestaque() : await this.repository.getVagas();
      vagas = [...vagas];

      if (apenasSalvas) {
        const favs = await this.obterFavoritos();
        vagas = vagas.filter((v) => favs.includes(v.id));
      }

      if (area && area !== 'Todas') {
        const normArea = this._normalize(area);
        vagas = vagas.filter(
          (v) => this._normalize(v.area).includes(normArea) || this._normalize(v.setorQuery).includes(normArea)
        );
      }

      if (modalidade && modalidade !== 'Todas') {
        vagas = vagas.filter((v) => this._normalize(v.modalidade) === this._normalize(modalidade));
      }

      if (contrato && contrato !== 'Todos') {
        vagas = vagas.filter((v) => this._normalize(v.contrato) === this._normalize(contrato));
      }

      if (termo) {
        const normTermo = this._normalize(termo);
        vagas = vagas.filter((v) => {
          const haystack = this._normalize(
            [v.titulo, v.empresaNome, v.area, v.localidade, v.modalidade, v.contrato, v.descricao, ...v.tags, ...v.requisitos].join(' ')
          );
          return haystack.includes(normTermo);
        });
      }

      if (ordenacao === 'maior-salario') {
        vagas.sort((a, b) => this._extrairMaiorSalario(b.salario) - this._extrairMaiorSalario(a.salario));
      } else if (ordenacao === 'az') {
        vagas.sort((a, b) => String(a.titulo || '').localeCompare(String(b.titulo || ''), 'pt-BR'));
      }

      return vagas;
    }

    async obterVaga(id) {
      return this.repository.getVagaById(id);
    }

    async podeCandidatar(vagaId) {
      const user = this.obterUsuarioLogado();
      if (!user) return { ok: false, motivo: 'login' };
      if (user.role !== 'candidato') return { ok: false, motivo: 'perfil' };
      if (await this.jaCandidatou(vagaId)) return { ok: false, motivo: 'duplicada' };
      return { ok: true };
    }

    async jaCandidatou(vagaId) {
      const lista = await this.listarCandidaturas();
      return lista.some((c) => c.vagaId === vagaId);
    }

    async registrarCandidatura(formData) {
    const check = await this.podeCandidatar(formData.vagaId);

    if (!check.ok) {
        const msgs = {
            login: 'Entre na sua conta de candidato para se candidatar.',
            perfil: 'Apenas contas de candidato podem enviar candidaturas.',
            duplicada: 'Você já se candidatou a esta vaga.'
        };

        throw new Error(msgs[check.motivo]);
    }

    const vaga = await this.obterVaga(formData.vagaId);

    if (!vaga || vaga.status !== 'aberta') {
        throw new Error('Esta vaga não está mais recebendo candidaturas.');
    }

    const dto = new CandidaturaQuickDTO({
        ...formData,
        vagaTitulo: vaga.titulo,
        empresaNome: vaga.empresaNome
    }).validate();

    return this.repository.saveCandidaturaLocal({
        vagaId: dto.vagaId,
        mensagem: dto.apresentacao
    });
}

    async listarCandidaturas() {
      const user = this.obterUsuarioLogado();
      return user ? this.repository.getCandidaturasLocal(user.uid, user.email) : [];
    }

async cancelarCandidatura(candidaturaId) {
    const user = this._exigirPerfil('candidato');

    if (!candidaturaId) {
        throw new Error('Candidatura inválida.');
    }

    return this.repository.cancelarCandidatura(candidaturaId);
}

    async obterFavoritos() {
      const user = this.obterUsuarioLogado();
      return this.repository.getFavoritos(user ? user.uid : null);
    }

    async alternarFavorito(vagaId) {
      const user = this.obterUsuarioLogado();
      if (user && user.role !== 'candidato') {
        throw new Error('Salvar vagas é um recurso exclusivo para candidatos.');
      }
      return this.repository.toggleFavorito(vagaId, user ? user.uid : null);
    }

    /* ==================== EMPRESA ==================== */
    _exigirPerfil(...roles) {
      const user = this.obterUsuarioLogado();
      if (!user || !roles.includes(user.role)) {
        throw new Error('Você não tem permissão para esta ação.');
      }
      return user;
    }

    async obterEmpresaLogada(user = this.obterUsuarioLogado()) {
      if (!user || user.role !== 'empresa') return null;
      const empresas = await this.repository.getEmpresas();
      return (
        empresas.find((e) => e.id === user.empresaId) ||
        empresas.find((e) => this._normalize(user.nome).includes(this._normalize(e.nome))) || {
          id: user.uid,
          nome: user.nome,
          setor: 'Empresa parceira',
          logoUrl: 'assets/img/Logo-WorkIN-Aba-Final.svg',
          descricao: `Conta corporativa em ${user.cidade || 'Matão, SP'}.`
        }
      );
    }

    async listarVagasDaEmpresa(user = this.obterUsuarioLogado()) {
  if (!user || user.role !== 'empresa') return [];

  const emp = await this.obterEmpresaLogada(user);
  if (!emp) return [];

  let todas = await this.repository.getTodasVagas();

  // Corrige vagas antigas criadas sem vínculo com a empresa.
  if (!this.repository.isHttp) {
    const semVinculo = todas.filter(
      v => !v.empresaId && String(v.id).startsWith('vaga-u')
    );

    for (const vaga of semVinculo) {
      await this.repository.updateVaga(vaga.id, {
        empresaId: emp.id,
        empresaNome: emp.nome,
        empresaLogo: emp.logoUrl || emp.logo || ''
      });
    }

    if (semVinculo.length) {
      todas = await this.repository.getTodasVagas();
    }
  }

  return todas
    .filter(v => v.status !== 'removida')
    .filter(v => v.empresaId === emp.id || v.empresaId === user.uid);
}

        async publicarVaga(raw) {
  const user = this._exigirPerfil('empresa');
  const empresa = await this.obterEmpresaLogada(user);

  if (!empresa) {
    throw new Error('Empresa não encontrada.');
  }

  const dto = new CreateVagaRequestDTO(raw)
    .validate()
    .toPlainObject();

  const vagaCriada = await this.repository.createVaga({
    empresaId: empresa.id,
    empresaNome: empresa.nome,
    empresaLogo: empresa.logoUrl || empresa.logo || '',
    titulo: dto.titulo,
    descricao: dto.descricao,
    requisitos: dto.requisitos,
    salario: dto.salario,
    modalidade: String(dto.modalidade).toLowerCase(),
    tipoContrato: dto.contrato,
    localizacao: dto.localidade
  });

  if (!vagaCriada?.id) {
    throw new Error('A vaga foi criada, mas não foi possível obter seu ID.');
  }

  await this.repository.setVagaStatus(vagaCriada.id, 'aberta');

  return this.repository.getVagaById(vagaCriada.id);
}
    async _vagaDaEmpresa(vagaId) {
      const user = this._exigirPerfil('empresa');
      const vagas = await this.listarVagasDaEmpresa(user);
      const vaga = vagas.find((v) => v.id === vagaId);
      if (!vaga) throw new Error('Esta vaga não pertence à sua empresa.');
      return vaga;
    }

      async editarVaga(vagaId, raw) {
      await this._vagaDaEmpresa(vagaId);

      const dto = new CreateVagaRequestDTO(raw).validate().toPlainObject();

      return this.repository.updateVaga(vagaId, {
        titulo: dto.titulo,
        descricao: dto.descricao,
        requisitos: dto.requisitos,
        salario: dto.salario,
        modalidade: String(dto.modalidade).toLowerCase(),
        tipoContrato: dto.contrato,
        localizacao: dto.localidade
      });
    }

    async alterarStatusVaga(vagaId, status) {
      const user = this.obterUsuarioLogado();
      if (user?.role === 'empresa') await this._vagaDaEmpresa(vagaId);
      else this._exigirPerfil('admin');
      return this.repository.setVagaStatus(vagaId, status);
    }

    async listarCandidatosDaEmpresa() {
      const [vagas, todas] = await Promise.all([
        this.listarVagasDaEmpresa(),
        this.repository.getCandidaturasLocal()
      ]);
      const ids = vagas.map((v) => v.id);
      return todas.filter((c) => ids.includes(c.vagaId));
    }

    async avaliarCandidatura(candId, status) {
      const todas = await this.repository.getCandidaturasLocal();
      const cand = todas.find((c) => c.id === candId);
      if (!cand) throw new Error('Candidatura não encontrada.');
      await this._vagaDaEmpresa(cand.vagaId);
      return this.repository.updateCandidaturaStatus(candId, status);
    }

    /* ==================== ADMIN ==================== */
    async listarUsuarios() {
      this._exigirPerfil('admin');
      return this.repository.listUsersSafe();
    }

    async criarUsuarioAdmin(rawData) {
      this._exigirPerfil('admin');
      const dto = new CreateUserRequestDTO(rawData).validate().toPlainObject();
      if (!this.repository.isHttp && (await this.repository.findUserByEmail(dto.email))) {
        throw new Error('Já existe uma conta cadastrada com este e-mail.');
      }
      return this.repository.createUser({
        ...dto,
        emailVerified: true,
        twoFactorEnabled: dto.role === 'empresa'
      });
    }

    async alterarPerfilUsuario(email, novoPerfil) {
      const admin = this._exigirPerfil('admin');
      if (admin.email.toLowerCase() === email.toLowerCase()) {
        throw new Error('Você não pode alterar o próprio perfil de administrador.');
      }
      const role = global.WorkIN.normalizeUserRole(novoPerfil);
      const updated = await this.repository.updateUser(email, { role });
      if (!updated) throw new Error('Usuário não encontrado.');
      return updated;
    }

    async alternarBloqueioUsuario(email) {
      const admin = this._exigirPerfil('admin');
      if (admin.email.toLowerCase() === email.toLowerCase()) {
        throw new Error('Você não pode bloquear a própria conta.');
      }
      const alvo = await this.repository.findUserByEmail(email);
      if (!alvo) throw new Error('Usuário não encontrado.');
      return this.repository.updateUser(email, { disabled: !alvo.disabled });
    }

    async listarTodasVagas() {
      this._exigirPerfil('admin');
      return this.repository.getTodasVagas();
    }

    async listarTodasCandidaturas() {
      this._exigirPerfil('admin');
      return this.repository.getCandidaturasLocal();
    }

    /* ==================== PERFIL DO USUARIO ==================== */
    async atualizarMeusDados(rawPatch) {
      const user = this.obterUsuarioLogado();
      if (!user) throw new Error('Faça login para atualizar seus dados.');
      const dto = new UpdateProfileDTO(rawPatch).validate().toPlainObject();
      if (user.role === 'candidato' && typeof rawPatch.twoFactorEnabled === 'boolean') {
        dto.twoFactorEnabled = rawPatch.twoFactorEnabled;
      }
      return this.repository.updateUser(user.email, dto);
    }

    /** Salva (ou remove, com string vazia) a foto de perfil do usuario logado */
    async atualizarFotoPerfil(dataUrl) {
      const user = this.obterUsuarioLogado();
      if (!user) throw new Error('Faça login para alterar sua foto.');
      if (dataUrl && !/^data:image\/(png|jpe?g|webp);base64,/.test(dataUrl) && !/^https?:\/\//i.test(dataUrl)) {
        throw new Error('Formato de imagem não suportado. Use JPG, PNG ou WEBP.');
      }
      if (dataUrl && dataUrl.length > 900000) {
        throw new Error('A imagem ficou grande demais. Escolha uma foto menor.');
      }
      return this.repository.setFotoPerfil(user.email, dataUrl);
    }

    /* ==================== VISUAL POR SETOR ==================== */
    obterVisualSetor(area = '') {
      const n = this._normalize(area);
      const mapa = [
        ['tec', 'tecnologia', 'fa-laptop-code', 'Tecnologia'],
        ['agro', 'agro', 'fa-seedling', 'Agronegócio'],
        ['ind', 'industria', 'fa-industry', 'Indústria'],
        ['ind', 'metal', 'fa-industry', 'Indústria'],
        ['saude', 'saude', 'fa-heart-pulse', 'Saúde'],
        ['design', 'design', 'fa-pen-nib', 'Design'],
        ['design', 'marketing', 'fa-pen-nib', 'Design'],
        ['log', 'logistica', 'fa-truck-fast', 'Logística'],
        ['const', 'constru', 'fa-helmet-safety', 'Construção'],
        ['edu', 'educa', 'fa-graduation-cap', 'Educação'],
        ['alim', 'aliment', 'fa-utensils', 'Alimentação'],
        ['ener', 'energia', 'fa-solar-panel', 'Energia'],
        ['ener', 'solar', 'fa-solar-panel', 'Energia']
      ];
      const hit = mapa.find(([, chave]) => n.includes(chave));
      return hit
        ? { key: hit[0], icon: hit[2], label: hit[3] }
        : { key: 'geral', icon: 'fa-briefcase', label: area || 'Geral' };
    }

    async obterResumoEmpresa(empresaId, excetoVagaId = null) {
      const [emp, perfil, vagas] = await Promise.all([
        this.repository.getEmpresaById(empresaId),
        this.repository.getPerfilEmpresa(empresaId),
        this.repository.getVagas()
      ]);
      const abertas = vagas.filter((v) => v.empresaId === empresaId);
      const anoAtual = new Date().getFullYear();
      return {
        empresa: emp,
        perfil,
        anosMercado: perfil?.fundacao ? Math.max(1, anoAtual - perfil.fundacao) : null,
        totalAbertas: abertas.length,
        outrasVagas: abertas.filter((v) => v.id !== excetoVagaId)
      };
    }

    /* ==================== CANDIDATOS EM DESTAQUE (EMPRESA) ==================== */
    async listarCandidatosDestaque() {
      const user = this._exigirPerfil('empresa');
      const emp = await this.obterEmpresaLogada(user);
      return this.repository.getCandidatosDestaque(emp ? emp.id : user.uid);
    }

    async alternarDestaqueCandidato(candId) {
      const user = this._exigirPerfil('empresa');
      const todas = await this.repository.getCandidaturasLocal();
      const cand = todas.find((c) => c.id === candId);
      if (!cand) throw new Error('Candidatura não encontrada.');
      await this._vagaDaEmpresa(cand.vagaId);
      const emp = await this.obterEmpresaLogada(user);
      return this.repository.toggleCandidatoDestaque(candId, emp ? emp.id : user.uid);
    }

    /* ==================== AUTENTICACAO ==================== */
    gerarToken6Digitos() {
      return String(Math.floor(100000 + Math.random() * 900000));
    }

    async cadastrarConta(rawData) {
      const dto = new CreateUserRequestDTO(rawData).validate();
      const plain = dto.toPlainObject();
      if (plain.role === 'admin') {
        throw new Error('Contas de administrador não podem ser criadas pelo cadastro público.');
      }
      if (this.repository.isHttp) {
        return this.repository.register(plain);
      }
      if (await this.repository.findUserByEmail(plain.email)) {
        throw new Error('Já existe uma conta cadastrada com este e-mail.');
      }
      const user = await this.repository.createUser({
        ...plain,
        twoFactorEnabled: plain.role === 'empresa'
      });
      const token = this.gerarToken6Digitos();
      return { user, token };
    }

    async autenticar(rawCredentials) {
      const dto = new LoginRequestDTO(rawCredentials).validate();
      const { email, password } = dto.toPlainObject();
      this._remember = rawCredentials.remember !== false;
      if (this.repository.isHttp) {
        return this.repository.login({ email, password, remember: this._remember });
      }
      const user = await this.repository.findUserByEmail(email);
      if (!user || user.password !== password) {
        throw new Error('E-mail ou senha inválidos. Verifique seus dados.');
      }
      if (user.disabled) {
        throw new Error('Esta conta está bloqueada pelo administrador.');
      }
      if (!user.emailVerified) {
        return { requiresVerification: true, user, token: this.gerarToken6Digitos() };
      }
      if (user.twoFactorEnabled) {
        return { requires2FA: true, user, token: this.gerarToken6Digitos() };
      }
      this.repository.setSessionUser(user, this._remember);
      return { requires2FA: false, user };
    }

    async confirmarVerificacao(email, code = '') {
      if (this.repository.isHttp) {
        const res = await this.repository.verifyCode('verify', email, code);
        return res?.user || this.obterUsuarioLogado();
      }
      const updated = await this.repository.updateUser(email, { emailVerified: true });
      if (updated) this.repository.setSessionUser(updated, this._remember !== false);
      return updated;
    }

    async solicitarRecuperacao(email) {
      const clean = String(email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        throw new Error('Informe um e-mail válido.');
      }
      if (this.repository.isHttp) {
        return this.repository.requestPasswordReset(clean);
      }
      if (!(await this.repository.findUserByEmail(clean))) {
        throw new Error('Não encontramos uma conta com este e-mail.');
      }
      return { email: clean, token: this.gerarToken6Digitos() };
    }

    async concluirLogin(email, code = '') {
      if (this.repository.isHttp) {
        const res = await this.repository.verifyCode('2fa', email, code);
        return res?.user || this.obterUsuarioLogado();
      }
      const user = await this.repository.findUserByEmail(email);
      if (!user) throw new Error('Conta não encontrada.');
      this.repository.setSessionUser(user, this._remember !== false);
      return this.repository.getSessionUser();
    }

    async redefinirSenha(email, novaSenha, confirmarSenha = null, code = '') {
      if (!novaSenha || novaSenha.length < 6) {
        throw new Error('A nova senha deve ter no mínimo 6 caracteres.');
      }
      if (confirmarSenha !== null && novaSenha !== confirmarSenha) {
        throw new Error('A confirmação da nova senha não confere.');
      }
      if (this.repository.isHttp) {
        return this.repository.verifyCode('reset', email, code, novaSenha);
      }
      const updated = await this.repository.updateUser(email, { password: novaSenha });
      if (!updated) {
        throw new Error('Conta não encontrada para o e-mail informado.');
      }
      return updated;
    }

    obterUsuarioLogado() {
      const sess = this.repository.getSessionUser();
      if (!sess) return null;
      if (this.repository.isHttp) {
        return sess;
      }
      const atual = this.repository.findUserByEmailSync(sess.email);
      if (!atual || atual.disabled) {
        this.repository.setSessionUser(null);
        return null;
      }
      return {
        ...sess,
        nome: atual.nome,
        telefone: atual.telefone,
        cidade: atual.cidade,
        role: atual.role,
        genero: atual.genero || '',
        dataNascimento: atual.dataNascimento || '',
        fotoUrl: this.repository.getFotoPerfilSync(atual.email),
        twoFactorEnabled: Boolean(atual.twoFactorEnabled)
      };
    }

    sair() {
      this.repository.setSessionUser(null);
    }

    _normalize(str) {
      return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
    }
  }

  global.WorkIN.WorkInService = WorkInService;
  global.WorkIN.service = new WorkInService();
})(window);
