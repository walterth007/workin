
const Usuario = require("../src/models/Usuario");
const UsuarioService = require("../src/services/UsuarioService");

async function testarUsuarioService() {
    const usuarios = new Map();
    const contas = new Map();

    const usuarioRepository = {
        async criar(dados) {
            const usuario = new Usuario(dados);
            usuarios.set(usuario.id, usuario);
            return usuario;
        },

        async buscarPorId(id) {
            return usuarios.get(id) || null;
        },

        async buscarPorEmail(email) {
            return [...usuarios.values()].find(
                usuario => usuario.email === email.toLowerCase().trim()
            ) || null;
        },

        async listarTodos() {
            return [...usuarios.values()];
        }
    };

    const autenticacaoRepository = {
        async criarConta({ nome, email, senha }) {
            const uid = `uid_teste_${contas.size + 1}`;

            contas.set(uid, { nome, email, senha });

            return {
                uid,
                nome,
                email
            };
        },

        async excluirConta(uid) {
            contas.delete(uid);
        }
    };

    const usuarioService = new UsuarioService(
        usuarioRepository,
        autenticacaoRepository
    );

    // Criando um candidato
    const candidato = await usuarioService.criarUsuario({
        nome: "Walter Araujo",
        email: "walter@email.com",
        senha: "senha123",
        tipo: Usuario.TIPOS.CANDIDATO
    });

    console.log("USUÁRIO CRIADO:");
    console.log(candidato);

    // Buscando usuário
    console.log("\nBUSCANDO USUÁRIO:");
    console.log(
        await usuarioService.buscarUsuarioPorId(candidato.id)
    );

    // Listando usuários
    console.log("\nLISTA DE USUÁRIOS:");
    console.log(await usuarioService.listarUsuarios());

    // Testando e-mail duplicado
    try {
        await usuarioService.criarUsuario({
            nome: "Outro Usuário",
            email: "walter@email.com",
            senha: "senha456",
            tipo: "candidato"
        });
    } catch (erro) {
        console.log("\nERRO ESPERADO:", erro.message);
    }

    // Testando tipo inválido
    try {
        await usuarioService.criarUsuario({
            nome: "Administrador Teste",
            email: "admin@email.com",
            senha: "senha789",
            tipo: "administrador"
        });
    } catch (erro) {
        console.log("\nERRO ESPERADO:", erro.message);
    }

    // Testando falha ao salvar o perfil
    const repositoryOriginal = usuarioRepository.criar;

    usuarioRepository.criar = async () => {
        throw new Error("Falha simulada ao salvar no Firestore.");
    };

    try {
        await usuarioService.criarUsuario({
            nome: "Usuário de Teste",
            email: "falha@email.com",
            senha: "senha123",
            tipo: "candidato"
        });
    } catch (erro) {
        console.log("\nFALHA DE CADASTRO SIMULADA:", erro.message);
    }

    usuarioRepository.criar = repositoryOriginal;

    console.log(
        "Contas restantes após a falha:",
        contas.size
    );
}

testarUsuarioService().catch(console.error);
