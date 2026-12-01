
const assert = require("assert");

const PerfilCandidatoRepository = require("../src/repositories/PerfilCandidatoRepository");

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
            id = `perfil-teste-${this.banco.proximoId++}`;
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
                exists: true,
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
        this.limite = null;
    }

    limit(quantidade) {
        this.limite = quantidade;
        return this;
    }

    async get() {
        let documentos = Array.from(this.dados.entries())
            .filter(([id, dados]) => {
                if (this.operador === "==") {
                    return dados[this.campo] === this.valor;
                }

                return false;
            })
            .map(([id, dados]) => ({
                id,
                exists: true,
                data: () => ({ ...dados })
            }));

        if (this.limite !== null) {
            documentos = documentos.slice(0, this.limite);
        }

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
async function testarPerfilRepository() {
    console.log("\nINICIANDO TESTES DO PERFILCANDIDATOREPOSITORY\n");

    const dbFake = new FakeFirestore();

    const perfilRepository = new PerfilCandidatoRepository(dbFake);

    // 1. Criar perfil
    const perfil = await perfilRepository.criar({
        usuarioId: "usuario-teste-1",
        telefone: "16999999999",
        endereco: "Matão - SP",
        resumo: "Estudante de Desenvolvimento de Software.",
        formacao: "Desenvolvimento de Software Multiplataforma",
        habilidades: ["JavaScript", "HTML", "CSS"]
    });

    assert.ok(perfil.id);
    assert.strictEqual(perfil.usuarioId, "usuario-teste-1");

    console.log("✓ Perfil cadastrado com sucesso.");

    // 2. Buscar perfil pelo ID
    const perfilEncontrado = await perfilRepository.buscarPorId(perfil.id);

    assert.ok(perfilEncontrado);
    assert.strictEqual(perfilEncontrado.id, perfil.id);

    console.log("✓ Perfil encontrado pelo ID.");

    // 3. Buscar perfil pelo usuário
    const perfilDoUsuario = await perfilRepository.buscarPorUsuarioId(
        "usuario-teste-1"
    );

    assert.ok(perfilDoUsuario);
    assert.strictEqual(perfilDoUsuario.usuarioId, "usuario-teste-1");

    console.log("✓ Perfil encontrado pelo usuário.");

    // 4. Bloquear perfil duplicado
    await assert.rejects(
        () => perfilRepository.criar({
            usuarioId: "usuario-teste-1",
            telefone: "16988888888"
        }),
        /Este usuário já possui um perfil/
    );

    console.log("✓ Cadastro de perfil duplicado bloqueado.");

    // 5. Atualizar perfil
    const perfilAtualizado = await perfilRepository.atualizar(
        perfil.id,
        {
            resumo: "Estudante interessado em desenvolvimento web.",
            habilidades: ["JavaScript", "HTML", "CSS", "C#"]
        }
    );

    assert.strictEqual(
        perfilAtualizado.resumo,
        "Estudante interessado em desenvolvimento web."
    );

    assert.ok(perfilAtualizado.habilidades.includes("C#"));

    console.log("✓ Perfil atualizado com sucesso.");

    // 6. Proteger o vínculo com o usuário
    const perfilProtegido = await perfilRepository.atualizar(
        perfil.id,
        {
            usuarioId: "outro-usuario"
        }
    );

    assert.strictEqual(
        perfilProtegido.usuarioId,
        "usuario-teste-1"
    );

    console.log("✓ Vínculo com o usuário protegido.");

    // 7. Listar todos os perfis
    const perfis = await perfilRepository.listarTodos();

    assert.strictEqual(perfis.length, 1);

    console.log("✓ Listagem de perfis funcionando.");

    // 8. Excluir perfil
    const perfilExcluido = await perfilRepository.excluir(perfil.id);

    assert.strictEqual(perfilExcluido.id, perfil.id);

    console.log("✓ Perfil excluído com sucesso.");

    // 9. Verificar perfil inexistente
    const perfilInexistente = await perfilRepository.buscarPorId(perfil.id);

    assert.strictEqual(perfilInexistente, null);

    console.log("✓ Busca de perfil inexistente tratada corretamente.");

    // 10. Impedir atualização de perfil inexistente
    await assert.rejects(
        () => perfilRepository.atualizar("perfil-inexistente", {
            resumo: "Teste"
        }),
        /Perfil não encontrado/
    );

    console.log("✓ Atualização de perfil inexistente bloqueada.");

    console.log("\nTODOS OS TESTES PASSARAM!\n");
}

testarPerfilRepository().catch(erro => {
    console.error("\nERRO NOS TESTES:", erro);
    process.exitCode = 1;
});
