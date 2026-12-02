const assert = require("node:assert/strict");

const Usuario = require("../src/models/Usuario");
const Empresa = require("../src/models/Empresa");
const EmpresaService = require("../src/services/EmpresaService");

async function testarEmpresaService() {
    const usuarios = new Map();
    const empresas = new Map();
    let proximoId = 1;

    const usuarioRepository = {
        async buscarPorId(id) {
            return usuarios.get(id) || null;
        }
    };

    const empresaRepository = {
        async criar(dados) {
            const empresa = new Empresa({
                ...dados,
                id: `empresa_${proximoId++}`
            });
            empresas.set(empresa.id, empresa);
            return empresa;
        },

        async buscarPorId(id) {
            return empresas.get(id) || null;
        },

        async buscarPorUsuarioId(usuarioId) {
            return [...empresas.values()].find(
                empresa => empresa.usuarioId === usuarioId
            ) || null;
        },

        async listarPendentes() {
            return [...empresas.values()].filter(
                empresa => empresa.status === Empresa.STATUS.PENDENTE
            );
        },

        async atualizarStatus(id, novoStatus, administradorId) {
            const empresa = empresas.get(id);

            if (!empresa) {
                throw new Error("Empresa não encontrada.");
            }

            empresa.status = novoStatus;
            empresa.aprovadaEm =
                novoStatus === Empresa.STATUS.APROVADA ? new Date() : null;
            empresa.aprovadaPor =
                novoStatus === Empresa.STATUS.APROVADA
                    ? administradorId
                    : null;

            return empresa;
        }
    };

    const service = new EmpresaService(
        empresaRepository,
        usuarioRepository
    );

    const usuarioEmpresa = new Usuario({
        id: "usuario_empresa",
        nome: "Empresa Teste",
        email: "empresa@email.com",
        tipo: Usuario.TIPOS.EMPRESA
    });

    usuarios.set(usuarioEmpresa.id, usuarioEmpresa);

    const administrador = new Usuario({
        id: "admin_1",
        nome: "Administrador",
        email: "admin@email.com",
        tipo: Usuario.TIPOS.ADMINISTRADOR
    });

    const usuarioComum = new Usuario({
        id: "usuario_comum",
        nome: "Candidato",
        email: "candidato@email.com",
        tipo: Usuario.TIPOS.CANDIDATO
    });

    usuarios.set(usuarioComum.id, usuarioComum);

    // Cadastro de empresa.
    const empresa = await service.criarEmpresa({
        usuarioId: usuarioEmpresa.id,
        razaoSocial: " Empresa Teste LTDA ",
        nomeFantasia: " Empresa Teste ",
        cnpj: "12.345.678/0001-99",
        descricao: "Empresa de demonstração"
    });

    assert.ok(empresa.id);
    assert.equal(empresa.razaoSocial, "Empresa Teste LTDA");
    assert.equal(empresa.nomeFantasia, "Empresa Teste");
    assert.equal(empresa.cnpj, "12345678000199");
    assert.equal(empresa.status, Empresa.STATUS.PENDENTE);

    // Empresa pendente não pode publicar vagas.
    await assert.rejects(
        () => service.verificarEmpresaAprovada(empresa.id),
        /Esta empresa ainda não foi aprovada/
    );

    // Listagem de empresas pendentes.
    const pendentes = await service.listarEmpresasPendentes();
    assert.equal(pendentes.length, 1);
    assert.equal(pendentes[0].id, empresa.id);

    // Impedir cadastro duplicado para o mesmo usuário.
    await assert.rejects(
        () => service.criarEmpresa({
            usuarioId: usuarioEmpresa.id,
            razaoSocial: "Outra Empresa LTDA",
            nomeFantasia: "Outra Empresa",
            cnpj: "98765432000199"
        }),
        /já possui uma empresa cadastrada/
    );

    const usuarioEmpresaCnpjInvalido = new Usuario({
    id: "empresa_cnpj_invalido",
    nome: "Empresa CNPJ Inválido",
    email: "cnpj@email.com",
    tipo: Usuario.TIPOS.EMPRESA
});

usuarios.set(usuarioEmpresaCnpjInvalido.id, usuarioEmpresaCnpjInvalido);

    // Validar CNPJ.
    await assert.rejects(
        () => service.criarEmpresa({
            usuarioId: usuarioEmpresaCnpjInvalido.id,
            razaoSocial: "Empresa Inválida LTDA",
            nomeFantasia: "Empresa Inválida",
            cnpj: "123"
        }),
        /CNPJ deve conter 14 números/
    );

    // Impedir cadastro por candidato.
    await assert.rejects(
        () => service.criarEmpresa({
            usuarioId: usuarioComum.id,
            razaoSocial: "Empresa Inválida LTDA",
            nomeFantasia: "Empresa Inválida",
            cnpj: "12345678000199"
        }),
        /Somente usuários do tipo empresa/
    );

    // Impedir cadastro com usuário inexistente.
    await assert.rejects(
        () => service.criarEmpresa({
            usuarioId: "usuario_inexistente",
            razaoSocial: "Empresa LTDA",
            nomeFantasia: "Empresa",
            cnpj: "12345678000199"
        }),
        /Usuário não encontrado/
    );

    // Impedir cadastro com usuário inativo.
    const usuarioInativo = new Usuario({
        id: "empresa_inativa",
        nome: "Empresa Inativa",
        email: "inativa@email.com",
        tipo: Usuario.TIPOS.EMPRESA,
        ativo: false
    });

    usuarios.set(usuarioInativo.id, usuarioInativo);

    await assert.rejects(
        () => service.criarEmpresa({
            usuarioId: usuarioInativo.id,
            razaoSocial: "Empresa Inativa LTDA",
            nomeFantasia: "Empresa Inativa",
            cnpj: "11111111000111"
        }),
        /Este usuário está inativo/
    );

    // Somente administrador pode aprovar.
    await assert.rejects(
        () => service.aprovarEmpresa(empresa.id, usuarioComum),
        /Apenas administradores/
    );

    // Aprovar empresa.
    const aprovada = await service.aprovarEmpresa(
        empresa.id,
        administrador
    );

    assert.equal(aprovada.status, Empresa.STATUS.APROVADA);
    assert.equal(aprovada.aprovadaPor, administrador.id);
    assert.ok(aprovada.aprovadaEm);

    // Empresa aprovada pode ser autorizada.
    const autorizada = await service.verificarEmpresaAprovada(empresa.id);
    assert.equal(autorizada.id, empresa.id);

    // Não permitir aprovar novamente.
    await assert.rejects(
        () => service.aprovarEmpresa(empresa.id, administrador),
        /Somente empresas pendentes/
    );

    // Criar uma segunda empresa para testar rejeição.
    const segundoUsuario = new Usuario({
        id: "usuario_empresa_2",
        nome: "Segunda Empresa",
        email: "empresa2@email.com",
        tipo: Usuario.TIPOS.EMPRESA
    });

    usuarios.set(segundoUsuario.id, segundoUsuario);

    const segundaEmpresa = await service.criarEmpresa({
        usuarioId: segundoUsuario.id,
        razaoSocial: "Segunda Empresa LTDA",
        nomeFantasia: "Segunda Empresa",
        cnpj: "22222222000122"
    });

    const rejeitada = await service.rejeitarEmpresa(
        segundaEmpresa.id,
        administrador
    );

    assert.equal(rejeitada.status, Empresa.STATUS.REJEITADA);

    // Empresa inexistente.
    await assert.rejects(
        () => service.buscarEmpresaPorId("empresa_inexistente"),
        /Empresa não encontrada/
    );

    console.log("✓ Cadastro, validações, aprovação, rejeição e autorização de empresas.");
    console.log("TODOS OS TESTES DO EMPRESASERVICE PASSARAM!");
}

testarEmpresaService().catch(erro => {
    console.error("ERRO NOS TESTES DE EMPRESA:", erro);
    process.exitCode = 1;
});
