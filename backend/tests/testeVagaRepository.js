
const assert = require("node:assert/strict");

const VagaRepository = require("../src/repositories/VagaRepository");
const Vaga = require("../src/models/Vaga");

// Banco de dados simulado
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
            id = `vaga-teste-${this.db.proximoId++}`;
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
    }

    async get() {
        const documentos = this.db.dados.get(this.nome) || new Map();

        const encontrados = [...documentos.entries()]
            .filter(([id, dados]) => {
                if (this.operador !== "==") {
                    throw new Error("Operador não suportado.");
                }

                return dados[this.campo] === this.valor;
            });

        return {
            empty: encontrados.length === 0,
            docs: encontrados.map(([id, dados]) => ({
                id,
                data: () => ({ ...dados })
            }))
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

// Testes do repositório
async function testarVagaRepository() {
    const dbFake = new FakeFirestore();
    const vagaRepository = new VagaRepository(dbFake);

    console.log("\nINICIANDO TESTES DO VAGAREPOSITORY\n");

    // 1. Criar primeira vaga
    const vaga1 = await vagaRepository.criar({
        empresaId: "empresa-teste-1",
        titulo: "Desenvolvedor JavaScript Júnior",
        descricao: "Desenvolvimento de aplicações web.",
        requisitos: ["JavaScript", "HTML", "CSS"],
        salario: 2500,
        modalidade: Vaga.MODALIDADES.HIBRIDO,
        tipoContrato: "CLT",
        localizacao: "Matão - SP",
        status: Vaga.STATUS.ABERTA
    });

    assert.ok(vaga1.id);

    console.log("✓ Primeira vaga cadastrada.");

    // 2. Criar segunda vaga
    await vagaRepository.criar({
        empresaId: "empresa-teste-1",
        titulo: "Estágio em Desenvolvimento",
        descricao: "Auxílio no desenvolvimento de sistemas.",
        requisitos: ["Lógica de programação"],
        salario: 1200,
        modalidade: Vaga.MODALIDADES.PRESENCIAL,
        tipoContrato: "Estágio",
        localizacao: "Matão - SP",
        status: Vaga.STATUS.ABERTA
    });

    console.log("✓ Segunda vaga cadastrada.");

    // 3. Criar terceira vaga
    await vagaRepository.criar({
        empresaId: "empresa-teste-2",
        titulo: "Analista de Sistemas",
        descricao: "Análise e manutenção de sistemas.",
        requisitos: ["SQL", "JavaScript"],
        salario: 3500,
        modalidade: Vaga.MODALIDADES.REMOTO,
        tipoContrato: "CLT",
        localizacao: "São Paulo - SP",
        status: Vaga.STATUS.RASCUNHO
    });

    console.log("✓ Terceira vaga cadastrada.");

    // 4. Buscar por ID
    const vagaEncontrada = await vagaRepository.buscarPorId(vaga1.id);

    assert.equal(vagaEncontrada.id, vaga1.id);

    console.log("✓ Busca por ID funcionando.");

    // 5. Listar todas
    const todasVagas = await vagaRepository.listarTodas();

    assert.equal(todasVagas.length, 3);

    console.log("✓ Listagem de todas as vagas funcionando.");

    // 6. Listar vagas abertas
    const vagasAbertas = await vagaRepository.listarAbertas();

    assert.equal(vagasAbertas.length, 2);

    console.log("✓ Listagem de vagas abertas funcionando.");

    // 7. Listar por empresa
    const vagasDaEmpresa = await vagaRepository.listarPorEmpresa(
        "empresa-teste-1"
    );

    assert.equal(vagasDaEmpresa.length, 2);

    console.log("✓ Busca de vagas por empresa funcionando.");

    // 8. Buscar por título
    const vagasJavaScript = await vagaRepository.buscarPorTitulo("JavaScript");

    assert.equal(vagasJavaScript.length, 1);

    console.log("✓ Pesquisa por título funcionando.");

    // 9. Atualizar vaga
    const vagaAtualizada = await vagaRepository.atualizar(vaga1.id, {
        salario: 3000
    });

    assert.equal(vagaAtualizada.salario, 3000);
    assert.ok(vagaAtualizada.atualizadaEm);

    console.log("✓ Atualização de vaga funcionando.");

    // 10. Verificar proteção do empresaId
    const vagaProtegida = await vagaRepository.atualizar(vaga1.id, {
        empresaId: "outra-empresa"
    });

    assert.equal(vagaProtegida.empresaId, "empresa-teste-1");

    console.log("✓ Proteção do vínculo com a empresa funcionando.");

    // 11. Excluir vaga
    const vagaExcluida = await vagaRepository.excluir(vaga1.id);

    assert.equal(vagaExcluida.id, vaga1.id);

    const vagasRestantes = await vagaRepository.listarTodas();

    assert.equal(vagasRestantes.length, 2);

    console.log("✓ Exclusão de vaga funcionando.");

    // 12. Verificar erro ao buscar vaga inexistente
    assert.equal(
        await vagaRepository.buscarPorId("vaga-inexistente"),
        null
    );

    console.log("✓ Busca de vaga inexistente tratada corretamente.");

    console.log("\nTODOS OS TESTES PASSARAM!");
}

testarVagaRepository().catch(erro => {
    console.error("\nERRO NOS TESTES:");
    console.error(erro);
    process.exitCode = 1;
});
