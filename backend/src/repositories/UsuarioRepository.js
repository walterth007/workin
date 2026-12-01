
const Usuario = require("../models/Usuario");

class UsuarioRepository {
    constructor(db) {
        this.db = db;
        this.colecao = this.db.collection("usuarios");
    }

    async criar(dadosUsuario) {
        const { id, ...dados } = dadosUsuario;

        if (!id) {
            throw new Error("O ID do usuário é obrigatório.");
        }

        const novoUsuario = new Usuario({
            ...dados,
            id
        });

        const dadosFirestore = {
            nome: novoUsuario.nome,
            email: novoUsuario.email,
            tipo: novoUsuario.tipo,
            ativo: novoUsuario.ativo,
            criadoEm: novoUsuario.criadoEm
        };

        await this.colecao.doc(id).set(dadosFirestore);

        return novoUsuario;
    }

    async buscarPorId(id) {
        const documento = await this.colecao.doc(id).get();

        if (!documento.exists) {
            return null;
        }

        return new Usuario({
            ...documento.data(),
            id: documento.id
        });
    }

    async buscarPorEmail(email) {
        const emailNormalizado = email.toLowerCase().trim();

        const resultado = await this.colecao
            .where("email", "==", emailNormalizado)
            .limit(1)
            .get();

        if (resultado.empty) {
            return null;
        }

        const documento = resultado.docs[0];

        return new Usuario({
            ...documento.data(),
            id: documento.id
        });
    }

    async listarTodos() {
        const resultado = await this.colecao.get();

        return resultado.docs.map(documento =>
            new Usuario({
                ...documento.data(),
                id: documento.id
            })
        );
    }
}

module.exports = UsuarioRepository;
