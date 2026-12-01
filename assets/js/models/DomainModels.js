/**
 * WorkIN — Domain Models (Clean Architecture / SOLID — padrão dev_nomad-main)
 * Entidades puras de domínio, totalmente desacopladas de banco de dados.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  class User {
    constructor({
      uid,
      nome,
      email,
      telefone = '',
      cidade = '',
      role = 'candidato',
      emailVerified = false,
      twoFactorEnabled = true,
      disabled = false,
      empresaId = null,
      genero = '',
      dataNascimento = '',
      createdAt = null
    }) {
      this.uid = uid || `usr_${Date.now()}`;
      this.nome = nome;
      this.email = email;
      this.telefone = telefone;
      this.cidade = cidade;
      this.role = role;
      this.emailVerified = Boolean(emailVerified);
      this.twoFactorEnabled = Boolean(twoFactorEnabled);
      this.disabled = Boolean(disabled);
      this.empresaId = empresaId;
      this.genero = genero;
      this.dataNascimento = dataNascimento;
      this.createdAt = createdAt || new Date().toISOString();
    }
  }

  class Empresa {
    constructor({ id, nome, setor, setorQuery, logoUrl, cidade, vagasAbertas, verificada = true, descricao = '' }) {
      this.id = id;
      this.nome = nome;
      this.setor = setor;
      this.setorQuery = setorQuery || setor;
      this.logoUrl = logoUrl;
      this.cidade = cidade || 'Matão, SP';
      this.vagasAbertas = Number(vagasAbertas) || 0;
      this.verificada = Boolean(verificada);
      this.descricao = descricao;
    }
  }

  class Vaga {
    constructor({
      id,
      titulo,
      empresaId,
      empresaNome,
      empresaLogo,
      area,
      setorQuery,
      modalidade,
      contrato,
      localidade,
      salario,
      horario = 'Horário comercial',
      contato = '',
      publicadaHa = 'Recente',
      tags = [],
      destaque = false,
      descricao = '',
      beneficios = [],
      requisitos = []
    }) {
      this.id = id;
      this.titulo = titulo;
      this.empresaId = empresaId;
      this.empresaNome = empresaNome;
      this.empresaLogo = empresaLogo;
      this.area = area;
      this.setorQuery = setorQuery || area;
      this.modalidade = modalidade;
      this.contrato = contrato;
      this.localidade = localidade;
      this.salario = salario;
      this.horario = horario;
      this.contato = contato;
      this.publicadaHa = publicadaHa;
      this.tags = Array.isArray(tags) ? tags : [];
      this.destaque = Boolean(destaque);
      this.descricao = descricao;
      this.beneficios = Array.isArray(beneficios) ? beneficios : [];
      this.requisitos = Array.isArray(requisitos) ? requisitos : [];
    }
  }

  global.WorkIN.Models = { User, Empresa, Vaga };
})(window);
