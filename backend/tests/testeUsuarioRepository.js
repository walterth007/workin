
const UsuarioRepository = require("../src/repositories/UsuarioRepository");

function criarFirestoreSimulado() {
    const documentos = new Map();

    const colecao = {
        doc(id) {
            return {
                async set(dados) {
                    documentos.set(id, { ...dados });
                },

                async get() {
                    const dados = documentos.get(id);

                    return {
                        exists: Boolean(dados),
                        id,
                        data: () => dados
                    };
                }
            };
        },

        where(campo, operador, valor) {
            return {
                limit() {
                    return {
                        async get() {
                            const encontrados = [...documentos.entries()]
                                .filter(([, dados]) => dados[campo] === valor)
                                .slice(0, 1);

                            return {
                                empty: encontrados.length === 0,
                                docs: encontrados.map(([id, dados]) => ({
                                    id,
                                    data: () => dados
                                }))
                            };
                        }
                    };
                }
            };
        },

        async get() {
            return {
                docs: [...documentos.entries()].map(([id, dados]) => ({
                    id,
                    data: () => dados
                }))
            };
        }
    };

    return {
        collection() {
            return colecao;
        }
    };
}

async function testarRepository() {
    const db = criarFirestoreSimulado();
    const usuarioRepository = new UsuarioRepository(db);

    await usuarioRepository.criar({
        id: "uid_candidato_123",
        nome: "Walter",
        email: "walter@email.com",
        tipo: "candidato"
    });

    await usuarioRepository.criar({
        id: "uid_empresa_456",
        nome: "Empresa Teste",
        email: "empresa@email.com",
        tipo: "empresa"
    });

    console.log("USUÁRIOS CADASTRADOS:");
    console.log(await usuarioRepository.listarTodos());

    console.log("\nBUSCANDO POR ID:");
    console.log(await usuarioRepository.buscarPorId("uid_candidato_123"));

    console.log("\nBUSCANDO POR EMAIL:");
    console.log(await usuarioRepository.buscarPorEmail("empresa@email.com"));
}

testarRepository().catch(console.error);
