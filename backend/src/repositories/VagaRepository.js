
const Vaga = require("../models/Vaga");

class VagaRepository {
    constructor(db) {
        this.db = db;
        this.colecao = this.db.collection("vagas");
    }

    async criar(dadosVaga) {
        const documento = this.colecao.doc();

        const novaVaga = new Vaga({
            ...dadosVaga,
            id: documento.id
        });

        const dadosFirestore = {
            empresaId: novaVaga.empresaId,
            titulo: novaVaga.titulo,
            descricao: novaVaga.descricao,
            requisitos: novaVaga.requisitos,
            salario: novaVaga.salario,
            modalidade: novaVaga.modalidade,
            tipoContrato: novaVaga.tipoContrato,
            localizacao: novaVaga.localizacao,
            status: novaVaga.status,
            criadaEm: novaVaga.criadaEm,
            atualizadaEm: novaVaga.atualizadaEm
        };

        await documento.set(dadosFirestore);

        return novaVaga;
    }

    async buscarPorId(id) {
        const documento = await this.colecao.doc(String(id)).get();

        if (!documento.exists) {
            return null;
        }

        return new Vaga({
            ...documento.data(),
            id: documento.id
        });
    }

    async listarTodas() {
        const resultado = await this.colecao.get();

        return resultado.docs.map(documento =>
            new Vaga({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    async listarPorEmpresa(empresaId) {
        const resultado = await this.colecao
            .where("empresaId", "==", empresaId)
            .get();

        return resultado.docs.map(documento =>
            new Vaga({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    async listarAbertas() {
        const resultado = await this.colecao
            .where("status", "==", Vaga.STATUS.ABERTA)
            .get();

        return resultado.docs.map(documento =>
            new Vaga({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    async buscarPorTitulo(titulo) {
        const tituloNormalizado = titulo.toLowerCase().trim();

        const vagas = await this.listarTodas();

        return vagas.filter(vaga =>
            vaga.titulo.toLowerCase().includes(tituloNormalizado)
        );
    }

    async atualizar(id, novosDados) {
        const documento = this.colecao.doc(String(id));
        const vagaExistente = await documento.get();

        if (!vagaExistente.exists) {
            throw new Error("Vaga não encontrada.");
        }

        const {
            id: idIgnorado,
            empresaId: empresaIgnorada,
            ...dadosAtualizaveis
        } = novosDados;

        const dadosAtualizacao = {
            ...dadosAtualizaveis,
            atualizadaEm: new Date()
        };

        await documento.update(dadosAtualizacao);

        return new Vaga({
            ...vagaExistente.data(),
            ...dadosAtualizacao,
            id: documento.id
        });
    }

    async excluir(id) {
        const documento = this.colecao.doc(String(id));
        const vagaExistente = await documento.get();

        if (!vagaExistente.exists) {
            throw new Error("Vaga não encontrada.");
        }

        await documento.delete();

        return new Vaga({
            ...vagaExistente.data(),
            id: documento.id
        });
    }
}

module.exports = VagaRepository;
