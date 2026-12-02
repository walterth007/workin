const assert = require("node:assert/strict");

const Usuario = require("../src/models/Usuario");
const PerfilCandidato = require("../src/models/PerfilCandidato");
const PerfilCandidatoService = require("../src/services/PerfilCandidatoService");

async function testarPerfilCandidatoService() {
    const usuarios = new Map();
    const perfis = new Map();
    let proximoId = 1;

    const usuarioRepository = {
        async buscarPorId(id) {
            return usuarios.get(id) || null;
        }
    };

    const perfilRepository = {
        async criar(dados) {
            const perfil = new PerfilCandidato({
                ...dados,
                id: `perfil_${proximoId++}`
            });

            perfis.set(perfil.id, perfil);
            return perfil;
        },

        async buscarPorUsuarioId(usuarioId) {
            return [...perfis.values()].find(
                perfil => perfil.usuarioId === usuarioId
            ) || null;
        },

        async atualizar(id, novosDados) {
            const perfil = perfis.get(id);

            if (!perfil) {
                throw new Error("Perfil não encontrado.");
            }

            Object.assign(perfil, novosDados);
            perfil.atualizadoEm = new Date();

            return perfil;
        },

        async excluir(id) {
            const perfil = perfis.get(id);

            if (!perfil) {
                throw new Error("Perfil não encontrado.");
            }

            perfis.delete(id);
            return perfil;
        }
    };

    const service = new PerfilCandidatoService(
        perfilRepository,
        usuarioRepository
    );

    const candidato = new Usuario({
        id: "candidato_1",
        nome: "Candidato Teste",
        email: "candidato@email.com",
        tipo: Usuario.TIPOS.CANDIDATO
    });

    usuarios.set(candidato.id, candidato);

    const empresa = new Usuario({
        id: "empresa_1",
        nome: "Empresa Teste",
        email: "empresa@email.com",
        tipo: Usuario.TIPOS.EMPRESA
    });

    usuarios.set(empresa.id, empresa);

    // Criar perfil.
    const perfil = await service.criarPerfil(candidato, {
        telefone: "16999999999",
        dataNascimento: "2005-05-20",
        endereco: "Matão - SP",
        resumo: "Estudante de Desenvolvimento de Software.",
        formacao: "Desenvolvimento de Software Multiplataforma",
        experiencia: "Projetos acadêmicos",
        habilidades: ["JavaScript", "HTML", "CSS", "C#"],
        curriculo: null
    });

    assert.ok(perfil.id);
    assert.equal(perfil.usuarioId, candidato.id);
    assert.equal(perfil.telefone, "16999999999");
    assert.deepEqual(
        perfil.habilidades,
        ["JavaScript", "HTML", "CSS", "C#"]
    );

    // Buscar o próprio perfil.
    const encontrado = await service.buscarMeuPerfil(candidato);
    assert.equal(encontrado.id, perfil.id);

    // Atualizar perfil.
    const atualizado = await service.atualizarMeuPerfil(candidato, {
        resumo: "Estudante interessado em desenvolvimento web.",
        habilidades: ["JavaScript", "HTML", "CSS", "C#", "Node.js"]
    });

    assert.equal(
        atualizado.resumo,
        "Estudante interessado em desenvolvimento web."
    );
    assert.ok(atualizado.habilidades.includes("Node.js"));

    // Impedir criação de perfil duplicado.
    await assert.rejects(
        () => service.criarPerfil(candidato, {
            resumo: "Tentativa duplicada"
        }),
        /já possui um perfil/
    );

    // Validar formato das habilidades na criação.
    const segundoCandidato = new Usuario({
        id: "candidato_2",
        nome: "Segundo Candidato",
        email: "candidato2@email.com",
        tipo: Usuario.TIPOS.CANDIDATO
    });

    usuarios.set(segundoCandidato.id, segundoCandidato);

    await assert.rejects(
        () => service.criarPerfil(segundoCandidato, {
            habilidades: "JavaScript"
        }),
        /As habilidades devem ser informadas em uma lista/
    );

    // Validar formato das habilidades na atualização.
    await assert.rejects(
        () => service.atualizarMeuPerfil(candidato, {
            habilidades: "JavaScript"
        }),
        /As habilidades devem ser informadas em uma lista/
    );

    // Impedir atualização sem campos válidos.
    await assert.rejects(
        () => service.atualizarMeuPerfil(candidato, {
            campoInexistente: "valor"
        }),
        /Nenhum campo válido/
    );

    // Impedir acesso por usuário que não é candidato.
    await assert.rejects(
        () => service.buscarMeuPerfil(empresa),
        /Apenas candidatos/
    );

    // Impedir acesso de usuário inativo.
    const candidatoInativo = new Usuario({
        id: "candidato_inativo",
        nome: "Candidato Inativo",
        email: "inativo@email.com",
        tipo: Usuario.TIPOS.CANDIDATO,
        ativo: false
    });

    usuarios.set(candidatoInativo.id, candidatoInativo);

    await assert.rejects(
        () => service.criarPerfil(candidatoInativo, {
            resumo: "Não deve ser criado"
        }),
        /Candidato não encontrado ou inativo/
    );

    // Impedir acesso de usuário inexistente.
    const candidatoInexistente = new Usuario({
        id: "candidato_inexistente",
        nome: "Inexistente",
        email: "inexistente@email.com",
        tipo: Usuario.TIPOS.CANDIDATO
    });

    await assert.rejects(
        () => service.buscarMeuPerfil(candidatoInexistente),
        /Candidato não encontrado ou inativo/
    );

    // Excluir perfil.
    const excluido = await service.excluirMeuPerfil(candidato);
    assert.equal(excluido.id, perfil.id);
    assert.equal(perfis.has(perfil.id), false);

    // Impedir consulta após exclusão.
    await assert.rejects(
        () => service.buscarMeuPerfil(candidato),
        /Perfil do candidato não encontrado/
    );

    // Impedir atualização após exclusão.
    await assert.rejects(
        () => service.atualizarMeuPerfil(candidato, {
            resumo: "Tentativa após exclusão"
        }),
        /Perfil do candidato não encontrado/
    );

    console.log("✓ Criação, consulta, atualização e exclusão de perfis.");
    console.log("✓ Validações de acesso, duplicidade, usuário e habilidades.");
    console.log("TODOS OS TESTES DO PERFILCANDIDATOSERVICE PASSARAM!");
}

testarPerfilCandidatoService().catch(erro => {
    console.error("ERRO NOS TESTES DE PERFIL:", erro);
    process.exitCode = 1;
});
