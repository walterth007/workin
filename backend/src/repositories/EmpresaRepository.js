
const Empresa = require("../models/Empresa");

class EmpresaRepository {
    constructor(db) {
        this.db = db;
        this.colecao = this.db.collection("empresas");
    }

    // Criar uma empresa
    async criar(dadosEmpresa) {
        const cnpjExistente = await this.colecao
            .where("cnpj", "==", dadosEmpresa.cnpj)
            .limit(1)
            .get();

        if (!cnpjExistente.empty) {
            throw new Error("Este CNPJ já está cadastrado.");
        }

        const documento = this.colecao.doc();

        const novaEmpresa = new Empresa({
            ...dadosEmpresa,
            id: documento.id
        });

        const dadosFirestore = {
            usuarioId: novaEmpresa.usuarioId,
            razaoSocial: novaEmpresa.razaoSocial,
            nomeFantasia: novaEmpresa.nomeFantasia,
            cnpj: novaEmpresa.cnpj,
            descricao: novaEmpresa.descricao,
            status: novaEmpresa.status,
            criadaEm: novaEmpresa.criadaEm,
            aprovadaEm: novaEmpresa.aprovadaEm,
            aprovadaPor: novaEmpresa.aprovadaPor
        };

        await documento.set(dadosFirestore);

        return novaEmpresa;
    }

    // Buscar empresa pelo ID
    async buscarPorId(id) {
        const documento = await this.colecao.doc(String(id)).get();

        if (!documento.exists) {
            return null;
        }

        return new Empresa({
            ...documento.data(),
            id: documento.id
        });
    }

    // Buscar empresa pelo ID do usuário responsável
    async buscarPorUsuarioId(usuarioId) {
        const resultado = await this.colecao
            .where("usuarioId", "==", usuarioId)
            .limit(1)
            .get();

        if (resultado.empty) {
            return null;
        }

        const documento = resultado.docs[0];

        return new Empresa({
            ...documento.data(),
            id: documento.id
        });
    }

    // Listar todas as empresas
    async listarTodas() {
        const resultado = await this.colecao.get();

        return resultado.docs.map(documento =>
            new Empresa({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    // Listar empresas pendentes
    async listarPendentes() {
        const resultado = await this.colecao
            .where("status", "==", Empresa.STATUS.PENDENTE)
            .get();

        return resultado.docs.map(documento =>
            new Empresa({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    // Atualizar status da empresa
    async atualizarStatus(id, novoStatus, administradorId) {
        const documento = this.colecao.doc(String(id));
        const empresaExistente = await documento.get();

        if (!empresaExistente.exists) {
            throw new Error("Empresa não encontrada.");
        }

        const dadosAtualizacao = {
            status: novoStatus,
            aprovadaEm:
                novoStatus === Empresa.STATUS.APROVADA
                    ? new Date()
                    : null,
            aprovadaPor:
                novoStatus === Empresa.STATUS.APROVADA
                    ? administradorId
                    : null
        };

        await documento.update(dadosAtualizacao);

        return new Empresa({
            ...empresaExistente.data(),
            ...dadosAtualizacao,
            id: documento.id
        });
    }
}

module.exports = EmpresaRepository;
