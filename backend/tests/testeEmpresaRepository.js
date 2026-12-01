
const assert = require("node:assert/strict");

const EmpresaRepository = require("../src/repositories/EmpresaRepository");
const Empresa = require("../src/models/Empresa");

// Banco de dados simulado para os testes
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
            id = `empresa-teste-${this.db.proximoId++}`;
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
                exists: true,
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

        let encontrados = [...documentos.entries()]
            .filter(([id, dados]) => {
                if (this.operador !== "==") {
                    throw new Error("Operador não suportado no teste.");
                }

                return dados[this.campo] === this.valor;
            })
            .slice(0, this.limite);

        const docs = encontrados.map(([id, dados]) => ({
            id,
            exists: true,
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
        const documento = this.obterColecao().get(this.id);

        return {
            id: this.id,
            exists: documento !== undefined,
            data: () => documento ? { ...documento } : undefined
        };
    }

    async update(dados) {
        const colecao = this.obterColecao();
        const documento = colecao.get(this.id);

        if (!documento) {
            throw new Error("Documento não encontrado.");
        }

        colecao.set(this.id, {
            ...documento,
            ...dados
        });
    }
}

// Testes do EmpresaRepository
async function testarEmpresaRepository() {
    const dbFake = new FakeFirestore();
    const empresaRepository = new EmpresaRepository(dbFake);

    console.log("\nINICIANDO TESTES DO EMPRESAREPOSITORY\n");

    // 1. Criar empresa
    const empresa = await empresaRepository.criar({
        usuarioId: "usuario-teste-1",
        razaoSocial: "Empresa Teste LTDA",
        nomeFantasia: "Empresa Teste",
        cnpj: "12345678000199",
        descricao: "Empresa do setor tecnológico."
    });

    assert.ok(empresa.id);
    assert.equal(empresa.nomeFantasia, "Empresa Teste");

    console.log("✓ Empresa cadastrada com sucesso.");

    // 2. Buscar empresa por ID
    const empresaEncontrada =
        await empresaRepository.buscarPorId(empresa.id);

    assert.equal(empresaEncontrada.id, empresa.id);

    console.log("✓ Empresa encontrada pelo ID.");

    // 3. Buscar empresa pelo usuário
    const empresaDoUsuario =
        await empresaRepository.buscarPorUsuarioId("usuario-teste-1");

    assert.equal(empresaDoUsuario.id, empresa.id);

    console.log("✓ Empresa encontrada pelo usuário.");

    // 4. Listar empresas pendentes
    const empresasPendentes =
        await empresaRepository.listarPendentes();

    assert.equal(empresasPendentes.length, 1);
    assert.equal(
        empresasPendentes[0].status,
        Empresa.STATUS.PENDENTE
    );

    console.log("✓ Empresas pendentes listadas.");

    // 5. Aprovar empresa
    const empresaAprovada =
        await empresaRepository.atualizarStatus(
            empresa.id,
            Empresa.STATUS.APROVADA,
            "administrador-teste-1"
        );

    assert.equal(empresaAprovada.status, Empresa.STATUS.APROVADA);
    assert.equal(
        empresaAprovada.aprovadaPor,
        "administrador-teste-1"
    );
    assert.ok(empresaAprovada.aprovadaEm);

    console.log("✓ Empresa aprovada com sucesso.");

    // 6. Listar todas as empresas
    const todasEmpresas = await empresaRepository.listarTodas();

    assert.equal(todasEmpresas.length, 1);

    console.log("✓ Todas as empresas listadas.");

    // 7. Verificar duplicidade de CNPJ
    await assert.rejects(
        empresaRepository.criar({
            usuarioId: "usuario-teste-2",
            razaoSocial: "Outra Empresa LTDA",
            nomeFantasia: "Outra Empresa",
            cnpj: "12345678000199"
        }),
        {
            message: "Este CNPJ já está cadastrado."
        }
    );

    console.log("✓ Duplicidade de CNPJ bloqueada.");

    console.log("\nTODOS OS TESTES PASSARAM!");
}

testarEmpresaRepository().catch(erro => {
    console.error("\nERRO NOS TESTES:");
    console.error(erro);
    process.exitCode = 1;
});
