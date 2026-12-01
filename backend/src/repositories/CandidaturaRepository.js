
const Candidatura = require("../models/Candidatura");

class CandidaturaRepository {
    constructor(db) {
        this.db = db;
        this.colecao = this.db.collection("candidaturas");
    }

    async criar(dadosCandidatura) {
        const candidaturaExistente = await this.colecao
            .where("candidatoId", "==", dadosCandidatura.candidatoId)
            .get();

        const jaInscrito = candidaturaExistente.docs.some(
            documento => documento.data().vagaId === dadosCandidatura.vagaId
        );

        if (jaInscrito) {
            throw new Error("Este candidato já se inscreveu nesta vaga.");
        }

        const documento = this.colecao.doc();

        const novaCandidatura = new Candidatura({
            ...dadosCandidatura,
            id: documento.id
        });

        const dadosFirestore = {
            candidatoId: novaCandidatura.candidatoId,
            vagaId: novaCandidatura.vagaId,
            status: novaCandidatura.status,
            mensagem: novaCandidatura.mensagem,
            criadaEm: novaCandidatura.criadaEm,
            atualizadaEm: novaCandidatura.atualizadaEm
        };

        await documento.set(dadosFirestore);

        return novaCandidatura;
    }

    async buscarPorId(id) {
        const documento = await this.colecao.doc(String(id)).get();

        if (!documento.exists) {
            return null;
        }

        return new Candidatura({
            ...documento.data(),
            id: documento.id
        });
    }

    async listarTodas() {
        const resultado = await this.colecao.get();

        return resultado.docs.map(documento =>
            new Candidatura({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    async listarPorCandidato(candidatoId) {
        const resultado = await this.colecao
            .where("candidatoId", "==", candidatoId)
            .get();

        return resultado.docs.map(documento =>
            new Candidatura({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    async listarPorVaga(vagaId) {
        const resultado = await this.colecao
            .where("vagaId", "==", vagaId)
            .get();

        return resultado.docs.map(documento =>
            new Candidatura({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    async listarPorStatus(status) {
        const resultado = await this.colecao
            .where("status", "==", status)
            .get();

        return resultado.docs.map(documento =>
            new Candidatura({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    async atualizarStatus(id, novoStatus) {
        const documento = this.colecao.doc(String(id));
        const candidaturaExistente = await documento.get();

        if (!candidaturaExistente.exists) {
            throw new Error("Candidatura não encontrada.");
        }

        const dadosAtualizacao = {
            status: novoStatus,
            atualizadaEm: new Date()
        };

        await documento.update(dadosAtualizacao);

        return new Candidatura({
            ...candidaturaExistente.data(),
            ...dadosAtualizacao,
            id: documento.id
        });
    }

    async excluir(id) {
        const documento = this.colecao.doc(String(id));
        const candidaturaExistente = await documento.get();

        if (!candidaturaExistente.exists) {
            throw new Error("Candidatura não encontrada.");
        }

        await documento.delete();

        return new Candidatura({
            ...candidaturaExistente.data(),
            id: documento.id
        });
    }
}

module.exports = CandidaturaRepository;
