
const PerfilCandidato = require("../models/PerfilCandidato");

class PerfilCandidatoRepository {
    constructor(db) {
        this.db = db;
        this.colecao = this.db.collection("perfisCandidatos");
    }

    async criar(dadosPerfil) {
        const perfilExistente = await this.buscarPorUsuarioId(
            dadosPerfil.usuarioId
        );

        if (perfilExistente) {
            throw new Error("Este usuário já possui um perfil.");
        }

        const documento = this.colecao.doc();

        const novoPerfil = new PerfilCandidato({
            ...dadosPerfil,
            id: documento.id
        });

        const dadosFirestore = {
            usuarioId: novoPerfil.usuarioId,
            telefone: novoPerfil.telefone,
            dataNascimento: novoPerfil.dataNascimento,
            endereco: novoPerfil.endereco,
            resumo: novoPerfil.resumo,
            formacao: novoPerfil.formacao,
            experiencia: novoPerfil.experiencia,
            habilidades: novoPerfil.habilidades,
            curriculo: novoPerfil.curriculo,
            atualizadoEm: novoPerfil.atualizadoEm
        };

        await documento.set(dadosFirestore);

        return novoPerfil;
    }

    async buscarPorId(id) {
        const documento = await this.colecao.doc(String(id)).get();

        if (!documento.exists) {
            return null;
        }

        return new PerfilCandidato({
            ...documento.data(),
            id: documento.id
        });
    }

    async buscarPorUsuarioId(usuarioId) {
        const resultado = await this.colecao
            .where("usuarioId", "==", usuarioId)
            .limit(1)
            .get();

        if (resultado.empty) {
            return null;
        }

        const documento = resultado.docs[0];

        return new PerfilCandidato({
            ...documento.data(),
            id: documento.id
        });
    }

    async listarTodos() {
        const resultado = await this.colecao.get();

        return resultado.docs.map(documento =>
            new PerfilCandidato({
                ...documento.data(),
                id: documento.id
            })
        );
    }

    async atualizar(id, novosDados) {
        const documento = this.colecao.doc(String(id));
        const perfilExistente = await documento.get();

        if (!perfilExistente.exists) {
            throw new Error("Perfil não encontrado.");
        }

        const {
            id: idIgnorado,
            usuarioId: usuarioIgnorado,
            ...dadosAtualizaveis
        } = novosDados;

        const dadosAtualizacao = {
            ...dadosAtualizaveis,
            atualizadoEm: new Date()
        };

        await documento.update(dadosAtualizacao);

        return new PerfilCandidato({
            ...perfilExistente.data(),
            ...dadosAtualizacao,
            id: documento.id
        });
    }

    async excluir(id) {
        const documento = this.colecao.doc(String(id));
        const perfilExistente = await documento.get();

        if (!perfilExistente.exists) {
            throw new Error("Perfil não encontrado.");
        }

        await documento.delete();

        return new PerfilCandidato({
            ...perfilExistente.data(),
            id: documento.id
        });
    }
}

module.exports = PerfilCandidatoRepository;
