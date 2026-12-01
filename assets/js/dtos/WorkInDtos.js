/**
 * WorkIN - Camada de DTOs e Permissoes (padrao referencias/dev_nomad-main)
 * Normaliza, valida e converte dados antes de chegarem aos Services e Repositories.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  const USER_ROLES = Object.freeze({
    CANDIDATO: 'candidato',
    EMPRESA: 'empresa',
    ADMIN: 'admin'
  });

  const ROLE_PERMISSIONS = Object.freeze({
    [USER_ROLES.CANDIDATO]: Object.freeze([
      'browse_jobs',
      'save_jobs',
      'apply_jobs',
      'view_own_applications',
      'edit_own_profile'
    ]),
    [USER_ROLES.EMPRESA]: Object.freeze([
      'view_company_home',
      'manage_company_jobs',
      'publish_jobs',
      'review_company_candidates',
      'edit_own_profile'
    ]),
    [USER_ROLES.ADMIN]: Object.freeze([
      'view_admin_home',
      'manage_users',
      'moderate_jobs',
      'view_all_companies',
      'view_all_applications'
    ])
  });

  const ROLE_ALIASES = Object.freeze({
    candidato: USER_ROLES.CANDIDATO,
    cliente: USER_ROLES.CANDIDATO,
    usuario: USER_ROLES.CANDIDATO,
    empresa: USER_ROLES.EMPRESA,
    recrutador: USER_ROLES.EMPRESA,
    admin: USER_ROLES.ADMIN,
    administrador: USER_ROLES.ADMIN
  });

  function normalizeUserRole(role) {
    if (!role) return USER_ROLES.CANDIDATO;
    const clean = String(role)
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const mapped = ROLE_ALIASES[clean];
    if (!mapped) {
      throw new Error(`Perfil inválido ("${role}"). Permitidos: candidato, empresa, admin.`);
    }
    return mapped;
  }

  class CreateUserRequestDTO {
    constructor(data = {}) {
      this.nome = data.nome !== undefined && data.nome !== null ? String(data.nome).trim() : '';
      this.email = data.email !== undefined && data.email !== null ? String(data.email).trim().toLowerCase() : '';
      this.telefone = data.telefone !== undefined && data.telefone !== null ? String(data.telefone).trim() : '';
      this.cidade = data.cidade !== undefined && data.cidade !== null ? String(data.cidade).trim() : '';
      this.password = data.password !== undefined && data.password !== null ? String(data.password) : '';
      this.confirmPassword = data.confirmPassword !== undefined && data.confirmPassword !== null ? String(data.confirmPassword) : '';
      this.role = normalizeUserRole(data.role);
    }

    validate() {
      if (!this.nome || this.nome.length < 3) {
        throw new Error('Informe o nome completo ou razão social (mínimo 3 caracteres).');
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(this.email)) {
        throw new Error('Formato de e-mail inválido.');
      }
      if (this.telefone) {
        const digits = this.telefone.replace(/\D/g, '');
        if (digits.length < 10) {
          throw new Error('Informe um telefone válido com DDD.');
        }
      }
      if (!this.password || this.password.length < 6) {
        throw new Error('A senha deve ter no mínimo 6 caracteres.');
      }
      if (this.confirmPassword && this.password !== this.confirmPassword) {
        throw new Error('A confirmação de senha não confere.');
      }
      return this;
    }

    toPlainObject() {
      return {
        nome: this.nome,
        email: this.email,
        telefone: this.telefone,
        cidade: this.cidade || 'Matão, SP',
        password: this.password,
        role: this.role,
        disabled: false
      };
    }
  }

  class LoginRequestDTO {
    constructor(data = {}) {
      this.email = data.email ? String(data.email).trim().toLowerCase() : '';
      this.password = data.password ? String(data.password) : '';
      this.remember = Boolean(data.remember);
    }

    validate() {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(this.email)) {
        throw new Error('Informe um e-mail válido para entrar.');
      }
      if (!this.password || this.password.length < 4) {
        throw new Error('Informe sua senha.');
      }
      return this;
    }

    toPlainObject() {
      return { email: this.email, password: this.password, remember: this.remember };
    }
  }

  class SearchFilterDTO {
    constructor(data = {}) {
      this.termo = data.termo !== undefined && data.termo !== null ? String(data.termo).trim() : '';
      this.area = data.area !== undefined && data.area !== null ? String(data.area).trim() : '';
      this.modalidade = data.modalidade !== undefined && data.modalidade !== null ? String(data.modalidade).trim() : '';
      this.contrato = data.contrato !== undefined && data.contrato !== null ? String(data.contrato).trim() : '';
      this.ordenacao = data.ordenacao !== undefined && data.ordenacao !== null ? String(data.ordenacao).trim() : 'recentes';
      this.apenasSalvas = Boolean(data.apenasSalvas);
    }

    validate() {
      if (this.termo.length > 100) {
        throw new Error('O termo de busca deve ter no máximo 100 caracteres.');
      }
      return this;
    }

    toPlainObject() {
      return {
        termo: this.termo.toLowerCase(),
        area: this.area,
        modalidade: this.modalidade,
        contrato: this.contrato,
        ordenacao: ['recentes', 'maior-salario', 'az'].includes(this.ordenacao) ? this.ordenacao : 'recentes',
        apenasSalvas: this.apenasSalvas
      };
    }
  }

  class CandidaturaQuickDTO {
    constructor(data = {}) {
      this.vagaId = data.vagaId ? String(data.vagaId).trim() : '';
      this.vagaTitulo = data.vagaTitulo ? String(data.vagaTitulo).trim() : '';
      this.empresaNome = data.empresaNome ? String(data.empresaNome).trim() : '';
      this.nome = data.nome ? String(data.nome).trim() : '';
      this.email = data.email ? String(data.email).trim().toLowerCase() : '';
      this.telefone = data.telefone ? String(data.telefone).trim() : '';
      this.linkCurriculo = data.linkCurriculo ? String(data.linkCurriculo).trim() : '';
      this.apresentacao = data.apresentacao ? String(data.apresentacao).trim() : '';
    }

    validate() {
      if (!this.vagaId) throw new Error('Selecione uma vaga válida.');
      if (!this.nome || this.nome.length < 3) throw new Error('Informe seu nome completo.');
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(this.email)) throw new Error('Informe um e-mail válido.');
      if (this.telefone && this.telefone.replace(/\D/g, '').length < 10) {
        throw new Error('Informe um telefone com DDD válido.');
      }
      if (this.linkCurriculo) {
        const candidateUrl = /^https?:\/\//i.test(this.linkCurriculo) ? this.linkCurriculo : `https://${this.linkCurriculo}`;
        try {
          const parsed = new URL(candidateUrl);
          if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) {
            throw new Error('invalid');
          }
          this.linkCurriculo = parsed.href;
        } catch (e) {
          throw new Error('Informe um link válido (ex.: https://linkedin.com/in/seu-perfil).');
        }
      }
      if (this.apresentacao.length > 300) {
        throw new Error('A apresentação curta deve ter no máximo 300 caracteres.');
      }
      return this;
    }

    toPlainObject() {
      return {
        vagaId: this.vagaId,
        vagaTitulo: this.vagaTitulo,
        empresaNome: this.empresaNome,
        nome: this.nome,
        email: this.email,
        telefone: this.telefone,
        linkCurriculo: this.linkCurriculo,
        apresentacao: this.apresentacao,
        status: 'Enviada',
        enviadoEm: new Date().toISOString()
      };
    }
  }

  class CreateVagaRequestDTO {
    constructor(data = {}) {
      this.titulo = String(data.titulo || '').trim();
      this.area = String(data.area || 'Tecnologia').trim();
      this.localidade = String(data.localidade || 'Matão, SP').trim();
      this.modalidade = String(data.modalidade || 'Presencial').trim();
      this.contrato = String(data.contrato || 'CLT').trim();
      this.salario = String(data.salario || 'A combinar').trim();
      this.horario = String(data.horario || 'Horário comercial').trim();
      this.descricao = String(data.descricao || '').trim();
      this.requisitos = String(data.requisitos || '');
      this.beneficios = String(data.beneficios || '');
    }

    validate() {
      if (this.titulo.length < 4) {
        throw new Error('Informe o título da vaga com pelo menos 4 caracteres.');
      }
      if (this.descricao.length < 20) {
        throw new Error('Descreva a vaga com pelo menos 20 caracteres.');
      }
      return this;
    }

    toPlainObject() {
      const splitLines = (txt) =>
        String(txt || '')
          .split(/\n|;/)
          .map((item) => item.trim())
          .filter(Boolean);

      return {
        titulo: this.titulo,
        area: this.area,
        setorQuery: this.area,
        localidade: this.localidade || 'Matão, SP',
        modalidade: this.modalidade,
        contrato: this.contrato,
        salario: this.salario || 'A combinar',
        horario: this.horario || 'Horário comercial',
        descricao: this.descricao,
        requisitos: splitLines(this.requisitos),
        beneficios: splitLines(this.beneficios)
      };
    }
  }

  class UpdateProfileDTO {
    constructor(data = {}) {
      this.nome = String(data.nome || '').trim();
      this.telefone = String(data.telefone || '').trim();
      this.cidade = String(data.cidade || '').trim();
      this.genero = String(data.genero || '').trim();
      this.dataNascimento = String(data.dataNascimento || '').trim();
    }

    validate() {
      if (this.nome.length < 3) {
        throw new Error('Informe um nome válido (mínimo 3 caracteres).');
      }
      if (this.telefone && this.telefone.replace(/\D/g, '').length < 10) {
        throw new Error('Informe um telefone válido com DDD.');
      }
      if (this.genero && !UpdateProfileDTO.GENEROS.includes(this.genero)) {
        throw new Error('Selecione uma opção de gênero válida.');
      }
      if (this.dataNascimento) {
        const nasc = new Date(`${this.dataNascimento}T00:00:00`);
        if (Number.isNaN(nasc.getTime())) throw new Error('Informe uma data de nascimento válida.');
        const hoje = new Date();
        let idade = hoje.getFullYear() - nasc.getFullYear();
        const m = hoje.getMonth() - nasc.getMonth();
        if (m < 0 || (m === 0 && hoje.getDate() < nasc.getDate())) idade--;
        if (idade < 14 || idade > 100) {
          throw new Error('A data de nascimento deve indicar idade entre 14 e 100 anos.');
        }
      }
      return this;
    }

    toPlainObject() {
      return {
        nome: this.nome,
        telefone: this.telefone,
        cidade: this.cidade || 'Matão, SP',
        genero: this.genero,
        dataNascimento: this.dataNascimento
      };
    }
  }

  UpdateProfileDTO.GENEROS = ['Masculino', 'Feminino', 'Outro', 'Prefiro não informar'];

  global.WorkIN.USER_ROLES = USER_ROLES;
  global.WorkIN.ROLE_PERMISSIONS = ROLE_PERMISSIONS;
  global.WorkIN.normalizeUserRole = normalizeUserRole;
  global.WorkIN.DTOs = {
    CreateUserRequestDTO,
    LoginRequestDTO,
    SearchFilterDTO,
    CandidaturaQuickDTO,
    CreateVagaRequestDTO,
    UpdateProfileDTO
  };
})(window);
