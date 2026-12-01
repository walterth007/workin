
const Usuario = require("../models/Usuario");

class UsuarioService {
    constructor(usuarioRepository, autenticacaoRepository) {
        this.usuarioRepository = usuarioRepository;
        this.autenticacaoRepository = autenticacaoRepository;
    }

    async criarUsuario(dadosUsuario) {
        const { nome, email, senha, tipo } = dadosUsuario;

        // Validação dos campos
        if (!nome || !email || !senha || !tipo) {
            throw new Error("Todos os campos são obrigatórios.");
        }

        if (typeof nome !== "string" || nome.trim().length < 3) {
            throw new Error("O nome deve ter pelo menos 3 caracteres.");
        }

        if (typeof email !== "string") {
            throw new Error("Informe um e-mail válido.");
        }

        const emailNormalizado = email.toLowerCase().trim();

        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado);

        if (!emailValido) {
            throw new Error("Informe um e-mail válido.");
        }

        if (typeof senha !== "string" || senha.length < 6) {
            throw new Error("A senha deve ter pelo menos 6 caracteres.");
        }

        const tiposPermitidos = [
            Usuario.TIPOS.CANDIDATO,
            Usuario.TIPOS.EMPRESA
        ];

        if (!tiposPermitidos.includes(tipo)) {
            throw new Error("Tipo de usuário inválido ou não permitido.");
        }

        // Verifica se o e-mail já existe no Firestore
        const usuarioExistente = await this.usuarioRepository.buscarPorEmail(
            emailNormalizado
        );

        if (usuarioExistente) {
            throw new Error("Este e-mail já está cadastrado.");
        }

        // Cria a conta no Firebase Authentication
        const conta = await this.autenticacaoRepository.criarConta({
            nome: nome.trim(),
            email: emailNormalizado,
            senha
        });

        try {
            // Salva os dados públicos no Firestore
            const usuario = await this.usuarioRepository.criar({
                id: conta.uid,
                nome: nome.trim(),
                email: emailNormalizado,
                tipo,
                ativo: true
            });

            return usuario;

        } catch (erro) {
            // Se o perfil não for salvo, remove a conta criada
            try {
                await this.autenticacaoRepository.excluirConta(conta.uid);
            } catch (erroExclusao) {
                console.error(
                    "Não foi possível remover a conta após falha no cadastro:",
                    erroExclusao.message
                );
            }

            throw erro;
        }
    }

    async buscarUsuarioPorId(id) {
        if (!id) {
            throw new Error("Informe o ID do usuário.");
        }

        const usuario = await this.usuarioRepository.buscarPorId(id);

        if (!usuario) {
            throw new Error("Usuário não encontrado.");
        }

        return usuario;
    }

    async listarUsuarios() {
        return await this.usuarioRepository.listarTodos();
    }
}

module.exports = UsuarioService;
