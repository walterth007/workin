
const assert = require("assert");

const CandidaturaRepository = require("../src/repositories/CandidaturaRepository");
const Candidatura = require("../src/models/Candidatura");

// Simulação do Firestore
class FakeFirestore {
    constructor() {
        this.dados = new Map();
        this.proximoId = 1;
    }

    collection(nome) {
        if (!this.dados.has(nome)) {
            this.dados.set(nome, new Map());
        }

        return new FakeCollection(this.dados.get(nome), this);
    }
}

class FakeCollection {
    constructor(dados, banco) {
        this.dados = dados;
        this.banco = banco;
    }

    doc(id) {
        if (!id) {
            id = `candidatura-teste-${this.banco.proximoId++}`;
        }

        return new FakeDocumentReference(id, this.dados);
    }

    where(campo, operador, valor) {
        return new FakeQuery(this.dados, campo, operador, valor);
    }

    async get() {
        const docs = Array.from(this.dados.entries()).map(
            ([id, dados]) => ({
                id,
                data: () => ({ ...dados })
            })
        );

        return { docs };
    }
}

class FakeQuery {
    constructor(dados, campo, operador, valor) {
        this.dados = dados;
        this.campo = campo;
        this.operador = operador;
        this.valor = valor;
    }

    async get() {
        const documentos = Array.from(this.dados.entries())
            .filter(([id, dados]) => {
                if (this.operador === "==") {
                    return dados[this.campo] === this.valor;
                }

                return false;
            })
            .map(([id, dados]) => ({
                id,
                data: () => ({ ...dados })
            }));

        return {
            docs: documentos,
            empty: documentos.length === 0
        };
    }
}

class FakeDocumentReference {
    constructor(id, dados) {
        this.id = id;
        this.dados = dados;
    }

    async set(dados) {
        this.dados.set(this.id, { ...dados });
    }

    async get() {
        const existe = this.dados.has(this.id);

        return {
            id: this.id,
            exists: existe,
            data: () => existe
                ? { ...this.dados.get(this.id) }
                : undefined
        };
    }

    async update(novosDados) {
        if (!this.dados.has(this.id)) {
            throw new Error("Documento não encontrado.");
        }

        const dadosAtuais = this.dados.get(this.id);

        this.dados.set(this.id, {
            ...dadosAtuais,
            ...novosDados
        });
    }

    async delete() {
        this.dados.delete(this.id);
    }
}

// Testes
async function testarCandidaturaRepository() {
    console.log("\nINICIANDO TESTES DO CANDIDATURAREPOSITORY\n");

    const dbFake = new FakeFirestore();

    const candidaturaRepository = new CandidaturaRepository(dbFake);

    // 1. Criar candidaturas
    const candidatura1 = await candidaturaRepository.criar({
        candidatoId: "candidato-1",
        vagaId: "vaga-5",
        mensagem: "Tenho interesse nesta oportunidade."
    });

    const candidatura2 = await candidaturaRepository.criar({
        candidatoId: "candidato-2",
        vagaId: "vaga-5",
        mensagem: "Tenho experiência na área."
    });

    await candidaturaRepository.criar({
        candidatoId: "candidato-1",
        vagaId: "vaga-8",
        mensagem: "Gostaria de participar do processo."
    });

    assert.ok(candidatura1.id);
    assert.ok(candidatura2.id);

    console.log("✓ Candidaturas cadastradas com sucesso.");

    // 2. Buscar por ID
    const encontrada = await candidaturaRepository.buscarPorId(
        candidatura1.id
    );

    assert.ok(encontrada);
    assert.strictEqual(encontrada.id, candidatura1.id);

    console.log("✓ Busca por ID funcionando.");

    // 3. Listar todas
    const todas = await candidaturaRepository.listarTodas();

    assert.strictEqual(todas.length, 3);

    console.log("✓ Listagem de todas as candidaturas funcionando.");

    // 4. Listar por candidato
    const doCandidato = await candidaturaRepository.listarPorCandidato(
        "candidato-1"
    );

    assert.strictEqual(doCandidato.length, 2);

    console.log("✓ Listagem por candidato funcionando.");

    // 5. Listar por vaga
    const daVaga = await candidaturaRepository.listarPorVaga("vaga-5");

    assert.strictEqual(daVaga.length, 2);

    console.log("✓ Listagem por vaga funcionando.");

    // 6. Atualizar status
    const atualizada = await candidaturaRepository.atualizarStatus(
        candidatura1.id,
        Candidatura.STATUS.EM_ANALISE
    );

    assert.strictEqual(
        atualizada.status,
        Candidatura.STATUS.EM_ANALISE
    );

    console.log("✓ Atualização de status funcionando.");

    // 7. Listar por status
    const emAnalise = await candidaturaRepository.listarPorStatus(
        Candidatura.STATUS.EM_ANALISE
    );

    assert.strictEqual(emAnalise.length, 1);

    console.log("✓ Filtragem por status funcionando.");

    // 8. Bloquear inscrição duplicada
    await assert.rejects(
        () => candidaturaRepository.criar({
            candidatoId: "candidato-1",
            vagaId: "vaga-5",
            mensagem: "Tentativa duplicada."
        }),
        /Este candidato já se inscreveu nesta vaga/
    );

    console.log("✓ Inscrição duplicada bloqueada.");

    // 9. Excluir candidatura
    const excluida = await candidaturaRepository.excluir(
        candidatura2.id
    );

    assert.strictEqual(excluida.id, candidatura2.id);

    console.log("✓ Exclusão de candidatura funcionando.");

    // 10. Verificar candidatura inexistente
    const inexistente = await candidaturaRepository.buscarPorId(
        candidatura2.id
    );

    assert.strictEqual(inexistente, null);

    console.log("✓ Busca de candidatura inexistente tratada corretamente.");

    // 11. Impedir exclusão inexistente
    await assert.rejects(
        () => candidaturaRepository.excluir("candidatura-inexistente"),
        /Candidatura não encontrada/
    );

    console.log("✓ Exclusão de candidatura inexistente bloqueada.");

    console.log("\nTODOS OS TESTES PASSARAM!\n");
}

testarCandidaturaRepository().catch(erro => {
    console.error("\nERRO NOS TESTES:", erro);
    process.exitCode = 1;
});
