class AutenticacaoRepository {
    constructor(auth) {
        this.auth = auth;
    }

    async criarConta({ nome, email, senha }) {
        const usuarioFirebase = await this.auth.createUser({
            displayName: nome,
            email: email,
            password: senha
        });

        return {
            uid: usuarioFirebase.uid,
            email: usuarioFirebase.email,
            nome: usuarioFirebase.displayName
        };
    }

    async excluirConta(uid) {
        await this.auth.deleteUser(uid);
    }
}

module.exports = AutenticacaoRepository;
