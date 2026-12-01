
const autorizarTipos = require("../src/middlewares/AutorizacaoMiddleware");

function executarTeste(descricao, usuario, tipoPermitido, statusEsperado, deveContinuar) {
    const req = {
        usuario
    };

    const res = {
        statusCode: null,
        dados: null,

        status(codigo) {
            this.statusCode = codigo;
            return this;
        },

        json(dados) {
            this.dados = dados;
            return this;
        }
    };

    let continuou = false;

    const next = () => {
        continuou = true;
    };

    const middleware = autorizarTipos(tipoPermitido);

    middleware(req, res, next);

    const passou =
        res.statusCode === statusEsperado &&
        continuou === deveContinuar;

    console.log(
        `${passou ? "✓" : "✗"} ${descricao}`
    );

    if (!passou) {
        console.log({
            statusRecebido: res.statusCode,
            continuou
        });

        process.exitCode = 1;
    }
}

// Teste 1: usuário não autenticado
executarTeste(
    "Bloqueia usuário não autenticado",
    null,
    "empresa",
    401,
    false
);

// Teste 2: candidato tentando acessar área de empresa
executarTeste(
    "Bloqueia candidato em rota exclusiva de empresa",
    { id: "123", tipo: "candidato" },
    "empresa",
    403,
    false
);

// Teste 3: empresa acessando sua área permitida
executarTeste(
    "Permite empresa em rota exclusiva de empresa",
    { id: "456", tipo: "empresa" },
    "empresa",
    null,
    true
);

// Teste 4: administrador tentando acessar rota exclusiva de candidato
executarTeste(
    "Bloqueia administrador em rota exclusiva de candidato",
    { id: "789", tipo: "administrador" },
    "candidato",
    403,
    false
);

if (!process.exitCode) {
    console.log("\nTodos os testes de autorização passaram!");
}
