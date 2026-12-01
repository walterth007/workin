
const Usuario = require("../src/models/Usuario");
const Empresa = require("../src/models/Empresa");
const PerfilCandidato = require("../src/models/PerfilCandidato");
const Vaga = require("../src/models/Vaga");
const Candidatura = require("../src/models/Candidatura");

const CandidaturaService = require("../src/services/CandidaturaService");

async function testarCandidaturaService() {
    // 1. Criar armazenamentos simulados em memória
    const usuarios = new Map();
    const empresas = new Map();
    const perfis = new Map();
    const vagas = new Map();
    const candidaturas = new Map();

    // 2. Simular os repositórios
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

            if (!candidatura) return null;

            candidatura.status = novoStatus;
            candidatura.atualizadaEm = new Date();

            return candidatura;
        }
    };

    // 3. Criar o serviço de candidaturas
    const candidaturaService = new CandidaturaService(
        candidaturaRepository,
        usuarioRepository,
        perfilRepository,
        vagaRepository,
        empresaRepository
    );

    // 4. Criar candidato de teste
    const candidato = new Usuario({
        id: "usuario_candidato_1",
        nome: "Candidato Teste",
        email: "candidato@email.com",
        tipo: Usuario.TIPOS.CANDIDATO
    });

    usuarios.set(candidato.id, candidato);

    // 5. Criar perfil do candidato
    const perfil = new PerfilCandidato({
        id: "perfil_1",
        usuarioId: candidato.id,
        telefone: "16999999999",
        resumo: "Estudante de desenvolvimento de software",
        habilidades: ["JavaScript", "HTML", "CSS"]
    });

    perfis.set(candidato.id, perfil);

    console.log("\nPERFIL CRIADO:");
    console.log(perfil);

    // 6. Criar usuário empresarial
    const usuarioEmpresa = new Usuario({
        id: "usuario_empresa_1",
        nome: "Empresa Teste",
        email: "empresa@email.com",
        tipo: Usuario.TIPOS.EMPRESA
    });

    usuarios.set(usuarioEmpresa.id, usuarioEmpresa);

    // 7. Criar empresa aprovada
    const empresa = new Empresa({
        id: "empresa_1",
        usuarioId: usuarioEmpresa.id,
        razaoSocial: "Empresa Teste LTDA",
        nomeFantasia: "Empresa Teste",
        cnpj: "12345678000199",
        descricao: "Empresa de demonstração",
        status: Empresa.STATUS.APROVADA
    });

    empresas.set(empresa.id, empresa);

    console.log("\nEMPRESA APROVADA:");
    console.log(empresa);

    // 8. Criar vaga aberta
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

    console.log("\nVAGA PUBLICADA:");
    console.log(vaga);

    // 9. Criar candidatura
    const candidatura = await candidaturaService.criarCandidatura(
        candidato,
        {
            vagaId: vaga.id,
            mensagem: "Tenho interesse nesta oportunidade!"
        }
    );

    console.log("\nCANDIDATURA CRIADA:");
    console.log(candidatura);

    // 10. Tentar candidatar novamente
    try {
        await candidaturaService.criarCandidatura(candidato, {
            vagaId: vaga.id,
            mensagem: "Tentativa duplicada"
        });
    } catch (erro) {
        console.log("\nERRO ESPERADO:", erro.message);
    }

    // 11. Listar candidaturas do candidato
    console.log("\nMINHAS CANDIDATURAS:");
    console.log(
        await candidaturaService.listarMinhasCandidaturas(candidato)
    );

    // 12. Empresa consultar candidatos da vaga
    console.log("\nCANDIDATURAS RECEBIDAS PELA EMPRESA:");
    console.log(
        await candidaturaService.listarCandidaturasDaVaga(
            usuarioEmpresa,
            vaga.id
        )
    );

    // 13. Empresa atualizar o status
    const candidaturaAtualizada =
        await candidaturaService.atualizarStatus(
            usuarioEmpresa,
            candidatura.id,
            Candidatura.STATUS.EM_ANALISE
        );

    console.log("\nCANDIDATURA EM ANÁLISE:");
    console.log(candidaturaAtualizada);

    // 14. Candidato cancelar a própria candidatura
    const candidaturaCancelada =
        await candidaturaService.cancelarCandidatura(
            candidato,
            candidatura.id
        );

    console.log("\nCANDIDATURA CANCELADA:");
    console.log(candidaturaCancelada);

    // 15. Testar acesso indevido
    try {
        await candidaturaService.listarCandidaturasDaVaga(
            candidato,
            vaga.id
        );
    } catch (erro) {
        console.log("\nERRO ESPERADO:", erro.message);
    }

    console.log("\nTESTE DE CANDIDATURAS FINALIZADO!");
}

testarCandidaturaService().catch(erro => {
    console.error("\nERRO NO TESTE:", erro);
    process.exitCode = 1;
});
