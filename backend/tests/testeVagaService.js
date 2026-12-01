
const assert = require("node:assert/strict");

const UsuarioRepository = require("../src/repositories/UsuarioRepository");
const EmpresaRepository = require("../src/repositories/EmpresaRepository");
const VagaRepository = require("../src/repositories/VagaRepository");

const UsuarioService = require("../src/services/UsuarioService");
const EmpresaService = require("../src/services/EmpresaService");
const VagaService = require("../src/services/VagaService");

const Usuario = require("../src/models/Usuario");
const Vaga = require("../src/models/Vaga");

// =====================================
// FIRESTORE SIMULADO
// =====================================

class FakeFirestore {
    constructor() {
        this.dados = new Map();
        this.proximoId = 1;
    }

    collection(nome) {
        return new FakeCollection(this, nome);
    }
}

class FakeCollection {
    constructor(db, nome) {
        this.db = db;
        this.nome = nome;
    }

    doc(id) {
        if (!id) {
            id = `teste-${this.db.proximoId++}`;
        }

        return new FakeDocumentReference(this.db, this.nome, id);
    }

    where(campo, operador, valor) {
        return new FakeQuery(this.db, this.nome, campo, operador, valor);
    }

    async get() {
        const documentos = this.db.dados.get(this.nome) || new Map();

        return {
            docs: [...documentos.entries()].map(([id, dados]) => ({
                id,
                data: () => ({ ...dados })
            }))
        };
    }
}

class FakeQuery {
    constructor(db, nome, campo, operador, valor) {
        this.db = db;
        this.nome = nome;
        this.campo = campo;
        this.operador = operador;
        this.valor = valor;
        this.limite = Infinity;
    }

    limit(quantidade) {
        this.limite = quantidade;
        return this;
    }

    async get() {
        const documentos = this.db.dados.get(this.nome) || new Map();

        const encontrados = [...documentos.entries()]
            .filter(([id, dados]) => {
                if (this.operador !== "==") {
                    throw new Error("Operador não suportado.");
                }

                return dados[this.campo] === this.valor;
            })
            .slice(0, this.limite);

        const docs = encontrados.map(([id, dados]) => ({
            id,
            data: () => ({ ...dados })
        }));

        return {
            empty: docs.length === 0,
            docs
        };
    }
}

class FakeDocumentReference {
    constructor(db, nome, id) {
        this.db = db;
        this.nome = nome;
        this.id = id;
    }

    obterColecao() {
        if (!this.db.dados.has(this.nome)) {
            this.db.dados.set(this.nome, new Map());
        }

        return this.db.dados.get(this.nome);
    }

    async set(dados) {
        this.obterColecao().set(this.id, { ...dados });
    }

    async get() {
        const dados = this.obterColecao().get(this.id);

        return {
            id: this.id,
            exists: dados !== undefined,
            data: () => dados ? { ...dados } : undefined
        };
    }

    async update(novosDados) {
        const colecao = this.obterColecao();
        const dados = colecao.get(this.id);

        if (!dados) {
            throw new Error("Documento não encontrado.");
        }

        colecao.set(this.id, {
            ...dados,
            ...novosDados
        });
    }

    async delete() {
        this.obterColecao().delete(this.id);
    }
}

// =====================================
// AUTENTICAÇÃO SIMULADA
// =====================================

class FakeAutenticacaoRepository {
    constructor() {
        this.proximoId = 1;
    }

    async criarConta({ nome, email }) {
        return {
            uid: `usuario-teste-${this.proximoId++}`,
            nome,
            email
        };
    }

    async excluirConta(uid) {
        return true;
    }
}

// =====================================
// TESTE INTEGRADO
// =====================================

async function testarVagaService() {
    const dbFake = new FakeFirestore();

    const autenticacaoRepository =
        new FakeAutenticacaoRepository();

    const usuarioRepository = new UsuarioRepository(dbFake);
    const empresaRepository = new EmpresaRepository(dbFake);
    const vagaRepository = new VagaRepository(dbFake);

    const usuarioService = new UsuarioService(
        usuarioRepository,
        autenticacaoRepository
    );

    const empresaService = new EmpresaService(
        empresaRepository,
        usuarioRepository
    );

    const vagaService = new VagaService(
        vagaRepository,
        empresaRepository
    );

    console.log("\nINICIANDO TESTES INTEGRADOS DO VAGASERVICE\n");

    // 1. Criar usuário empresarial
    const usuarioEmpresa = await usuarioService.criarUsuario({
        nome: "Empresa Teste",
        email: "empresa@email.com",
        senha: "senha123",
        tipo: Usuario.TIPOS.EMPRESA
    });

    assert.ok(usuarioEmpresa.id);

    console.log("✓ Usuário empresarial criado.");

    // 2. Cadastrar empresa
    const empresa = await empresaService.criarEmpresa({
        usuarioId: usuarioEmpresa.id,
        razaoSocial: "Empresa Teste LTDA",
        nomeFantasia: "Empresa Teste",
        cnpj: "12345678000199"
    });

    assert.ok(empresa.id);

    console.log("✓ Empresa cadastrada.");

    // 3. Aprovar empresa
    const administrador = {
        id: "administrador-teste",
        tipo: Usuario.TIPOS.ADMINISTRADOR
    };

    await empresaService.aprovarEmpresa(
        empresa.id,
        administrador
    );

    console.log("✓ Empresa aprovada.");

    // 4. Criar vaga
    const vaga = await vagaService.criarVaga({
        empresaId: empresa.id,
        titulo: "Desenvolvedor Júnior",
        descricao: "Vaga para desenvolvedor iniciante.",
        requisitos: ["JavaScript", "HTML", "CSS"],
        salario: 2500,
        modalidade: Vaga.MODALIDADES.HIBRIDO,
        tipoContrato: "CLT",
        localizacao: "Matão - SP"
    });

    assert.ok(vaga.id);
    assert.equal(vaga.status, Vaga.STATUS.RASCUNHO);

    console.log("✓ Vaga criada como rascunho.");

    // 5. Publicar vaga
    const vagaPublicada = await vagaService.publicarVaga(
        vaga.id,
        empresa.id
    );

    assert.equal(vagaPublicada.status, Vaga.STATUS.ABERTA);

    console.log("✓ Vaga publicada.");

    // 6. Listar vagas abertas
    const vagasAbertas = await vagaService.listarVagasAbertas();

    assert.equal(vagasAbertas.length, 1);

    console.log("✓ Vagas abertas listadas.");

    // 7. Pausar vaga
    const vagaPausada = await vagaService.pausarVaga(
        vaga.id,
        empresa.id
    );

    assert.equal(vagaPausada.status, Vaga.STATUS.PAUSADA);

    console.log("✓ Vaga pausada.");

    // 8. Encerrar vaga
    const vagaEncerrada = await vagaService.encerrarVaga(
        vaga.id,
        empresa.id
    );

    assert.equal(vagaEncerrada.status, Vaga.STATUS.ENCERRADA);

    console.log("✓ Vaga encerrada.");

    // 9. Impedir alteração por outra empresa
    await assert.rejects(
        vagaService.excluirVaga(
            vaga.id,
            "outra-empresa"
        ),
        {
            message: "Você não tem permissão para alterar esta vaga."
        }
    );

    console.log("✓ Acesso de outra empresa bloqueado.");

    // 10. Verificar listagem por empresa
    const vagasDaEmpresa =
        await vagaService.listarVagasPorEmpresa(empresa.id);

    assert.equal(vagasDaEmpresa.length, 1);

    console.log("✓ Vagas vinculadas à empresa corretamente.");

    console.log("\nTODOS OS TESTES INTEGRADOS PASSARAM!");
}

testarVagaService().catch(erro => {
    console.error("\nERRO NOS TESTES:");
    console.error(erro);
    process.exitCode = 1;
});
