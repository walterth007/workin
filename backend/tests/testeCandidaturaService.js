const assert = require("node:assert/strict");

const Usuario = require("../src/models/Usuario");
const Empresa = require("../src/models/Empresa");
const PerfilCandidato = require("../src/models/PerfilCandidato");
const Vaga = require("../src/models/Vaga");
const Candidatura = require("../src/models/Candidatura");
const CandidaturaService = require("../src/services/CandidaturaService");

async function testarCandidaturaService() {
    const usuarios = new Map();
    const empresas = new Map();
    const perfis = new Map();
    const vagas = new Map();
    const candidaturas = new Map();

    const usuarioRepository = {
        async buscarPorId(id) {
            return usuarios.get(id) || null;
        }
    };

    const empresaRepository = {
        async buscarPorId(id) {
            return empresas.get(id) || null;
        },
        async buscarPorUsuarioId(usuarioId) {
            return [...empresas.values()].find(
                empresa => empresa.usuarioId === usuarioId
            ) || null;
        }
    };

    const perfilRepository = {
        async buscarPorUsuarioId(usuarioId) {
            return perfis.get(usuarioId) || null;
        }
    };

    const vagaRepository = {
        async buscarPorId(id) {
            return vagas.get(id) || null;
        }
    };

    const candidaturaRepository = {
        async criar(dados) {
            const candidatura = new Candidatura({
                ...dados,
                id: `candidatura_${candidaturas.size + 1}`
            });
            candidaturas.set(candidatura.id, candidatura);
            return candidatura;
        },
        async buscarPorId(id) {
            return candidaturas.get(id) || null;
        },
        async listarPorCandidato(candidatoId) {
            return [...candidaturas.values()].filter(
                candidatura => candidatura.candidatoId === candidatoId
            );
        },
        async listarPorVaga(vagaId) {
            return [...candidaturas.values()].filter(
                candidatura => candidatura.vagaId === vagaId
            );
        },
        async atualizarStatus(id, novoStatus) {
            const candidatura = candidaturas.get(id);
            if (!candidatura) throw new Error("Candidatura não encontrada.");
            candidatura.status = novoStatus;
            candidatura.atualizadaEm = new Date();
            return candidatura;
        }
    };

    const service = new CandidaturaService(
        candidaturaRepository,
        usuarioRepository,
        perfilRepository,
        vagaRepository,
        empresaRepository
    );

    const candidato = new Usuario({
        id: "usuario_candidato_1",
        nome: "Candidato Teste",
        email: "candidato@email.com",
        tipo: Usuario.TIPOS.CANDIDATO
    });
    usuarios.set(candidato.id, candidato);

    const perfil = new PerfilCandidato({
        id: "perfil_1",
        usuarioId: candidato.id,
        telefone: "16999999999",
        resumo: "Estudante de desenvolvimento de software",
        habilidades: ["JavaScript", "HTML", "CSS"]
    });
    perfis.set(candidato.id, perfil);

    const usuarioEmpresa = new Usuario({
        id: "usuario_empresa_1",
        nome: "Empresa Teste",
        email: "empresa@email.com",
        tipo: Usuario.TIPOS.EMPRESA
    });
    usuarios.set(usuarioEmpresa.id, usuarioEmpresa);

    const empresa = new Empresa({
        id: "empresa_1",
        usuarioId: usuarioEmpresa.id,
        razaoSocial: "Empresa Teste LTDA",
        nomeFantasia: "Empresa Teste",
        cnpj: "12345678000199",
        status: Empresa.STATUS.APROVADA
    });
    empresas.set(empresa.id, empresa);

    const vaga = new Vaga({
        id: "vaga_1",
        empresaId: empresa.id,
        titulo: "Desenvolvedor Júnior",
        descricao: "Vaga para desenvolvedor iniciante.",
        requisitos: ["JavaScript", "HTML", "CSS"],
        salario: 2500,
        modalidade: Vaga.MODALIDADES.HIBRIDO,
        tipoContrato: "CLT",
        localizacao: "Matão - SP",
        status: Vaga.STATUS.ABERTA
    });
    vagas.set(vaga.id, vaga);

    // Criar candidatura e validar os dados persistidos no repositório simulado.
    const candidatura = await service.criarCandidatura(candidato, {
        vagaId: vaga.id,
        mensagem: "  Tenho interesse nesta oportunidade!  "
    });

    assert.ok(candidatura.id);
    assert.equal(candidatura.candidatoId, candidato.id);
    assert.equal(candidatura.vagaId, vaga.id);
    assert.equal(candidatura.mensagem, "Tenho interesse nesta oportunidade!");
    assert.equal(candidatura.status, Candidatura.STATUS.ENVIADA);

    // Impedir candidatura duplicada.
    await assert.rejects(
        () => service.criarCandidatura(candidato, {
            vagaId: vaga.id,
            mensagem: "Tentativa duplicada"
        }),
        /Você já se candidatou a esta vaga/
    );

    // Candidato consulta apenas as próprias candidaturas.
    const minhas = await service.listarMinhasCandidaturas(candidato);
    assert.equal(minhas.length, 1);
    assert.equal(minhas[0].id, candidatura.id);

    // Empresa aprovada consulta candidaturas da própria vaga.
    const recebidas = await service.listarCandidaturasDaVaga(
        usuarioEmpresa,
        vaga.id
    );
    assert.equal(recebidas.length, 1);
    assert.equal(recebidas[0].id, candidatura.id);

    // Empresa atualiza o status para análise.
    const emAnalise = await service.atualizarStatus(
        usuarioEmpresa,
        candidatura.id,
        Candidatura.STATUS.EM_ANALISE
    );
    assert.equal(emAnalise.status, Candidatura.STATUS.EM_ANALISE);

    // Impedir status inválido.
    await assert.rejects(
        () => service.atualizarStatus(
            usuarioEmpresa,
            candidatura.id,
            "status_invalido"
        ),
        /Status de candidatura inválido/
    );

    // Candidato cancela a própria candidatura.
    const cancelada = await service.cancelarCandidatura(
        candidato,
        candidatura.id
    );
    assert.equal(cancelada.status, Candidatura.STATUS.CANCELADA);

    // Impedir novo cancelamento após finalização.
    await assert.rejects(
        () => service.cancelarCandidatura(candidato, candidatura.id),
        /não pode mais ser cancelada/
    );

    // Impedir candidato de acessar a área de candidaturas da empresa.
    await assert.rejects(
        () => service.listarCandidaturasDaVaga(candidato, vaga.id),
        /Apenas empresas podem realizar esta ação/
    );

    // Impedir candidatura sem perfil.
    const candidatoSemPerfil = new Usuario({
        id: "usuario_sem_perfil",
        nome: "Sem Perfil",
        email: "semperfil@email.com",
        tipo: Usuario.TIPOS.CANDIDATO
    });
    usuarios.set(candidatoSemPerfil.id, candidatoSemPerfil);

    await assert.rejects(
        () => service.criarCandidatura(candidatoSemPerfil, { vagaId: vaga.id }),
        /Complete seu perfil antes de se candidatar/
    );

    // Impedir candidatura de usuário inativo.
    const candidatoInativo = new Usuario({
        id: "usuario_inativo",
        nome: "Inativo",
        email: "inativo@email.com",
        tipo: Usuario.TIPOS.CANDIDATO,
        ativo: false
    });
    usuarios.set(candidatoInativo.id, candidatoInativo);
    perfis.set(candidatoInativo.id, new PerfilCandidato({
        usuarioId: candidatoInativo.id
    }));

    await assert.rejects(
        () => service.criarCandidatura(candidatoInativo, { vagaId: vaga.id }),
        /Candidato não encontrado ou inativo/
    );

    // Impedir candidatura em vaga encerrada.
    const vagaEncerrada = new Vaga({
        id: "vaga_encerrada",
        empresaId: empresa.id,
        titulo: "Vaga encerrada",
        descricao: "Não recebe mais candidaturas.",
        modalidade: Vaga.MODALIDADES.PRESENCIAL,
        tipoContrato: "CLT",
        status: Vaga.STATUS.ENCERRADA
    });
    vagas.set(vagaEncerrada.id, vagaEncerrada);

    await assert.rejects(
        () => service.criarCandidatura(candidato, { vagaId: vagaEncerrada.id }),
        /Esta vaga não está disponível para candidaturas/
    );

    // Impedir empresa de consultar vaga pertencente a outra empresa.
    const outroUsuarioEmpresa = new Usuario({
        id: "usuario_empresa_2",
        nome: "Outra Empresa",
        email: "outraempresa@email.com",
        tipo: Usuario.TIPOS.EMPRESA
    });
    usuarios.set(outroUsuarioEmpresa.id, outroUsuarioEmpresa);

    const outraEmpresa = new Empresa({
        id: "empresa_2",
        usuarioId: outroUsuarioEmpresa.id,
        razaoSocial: "Outra Empresa LTDA",
        nomeFantasia: "Outra Empresa",
        cnpj: "98765432000199",
        status: Empresa.STATUS.APROVADA
    });
    empresas.set(outraEmpresa.id, outraEmpresa);

    await assert.rejects(
        () => service.listarCandidaturasDaVaga(outroUsuarioEmpresa, vaga.id),
        /não pertence à sua empresa/
    );

    console.log("✓ Criação, listagem, duplicidade, autorização e status de candidaturas.");
    console.log("✓ Validações de perfil, usuário ativo, vaga aberta e propriedade da vaga.");
    console.log("\nTODOS OS TESTES DO CANDIDATURASERVICE PASSARAM!\n");
}

testarCandidaturaService().catch(erro => {
    console.error("\nERRO NOS TESTES DO CANDIDATURASERVICE:");
    console.error(erro);
    process.exitCode = 1;
});
