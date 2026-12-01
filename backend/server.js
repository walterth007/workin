
const express = require("express");
const cors = require("cors");
const path = require("path");

// Firebase
const { db, auth } = require("./src/config/firebase");

// Middlewares
const criarAutenticacaoMiddleware = require("./src/middlewares/AutenticacaoMiddleware");
const autorizarTipos = require("./src/middlewares/AutorizacaoMiddleware");

// Repositories
const UsuarioRepository = require("./src/repositories/UsuarioRepository");
const AutenticacaoRepository = require("./src/repositories/AutenticacaoRepository");
const EmpresaRepository = require("./src/repositories/EmpresaRepository");
const PerfilCandidatoRepository = require("./src/repositories/PerfilCandidatoRepository");
const VagaRepository = require("./src/repositories/VagaRepository");
const CandidaturaRepository = require("./src/repositories/CandidaturaRepository");

// Services
const UsuarioService = require("./src/services/UsuarioService");
const EmpresaService = require("./src/services/EmpresaService");
const PerfilCandidatoService = require("./src/services/PerfilCandidatoService");
const VagaService = require("./src/services/VagaService");
const CandidaturaService = require("./src/services/CandidaturaService");

// Controllers
const UsuarioController = require("./src/controllers/UsuarioController");
const EmpresaController = require("./src/controllers/EmpresaController");
const PerfilCandidatoController = require("./src/controllers/PerfilCandidatoController");
const VagaController = require("./src/controllers/VagaController");
const CandidaturaController = require("./src/controllers/CandidaturaController");

// Routes
const UsuarioRoutes = require("./src/routes/UsuarioRoutes");
const EmpresaRoutes = require("./src/routes/EmpresaRoutes");
const PerfilCandidatoRoutes = require("./src/routes/PerfilCandidatoRoutes");
const VagaRoutes = require("./src/routes/VagaRoutes");
const CandidaturaRoutes = require("./src/routes/CandidaturaRoutes");

const app = express();

// Middlewares globais
app.use(cors());
app.use(express.json());

// 1. Repositories
const usuarioRepository = new UsuarioRepository(db);
const autenticacaoRepository = new AutenticacaoRepository(auth);

const empresaRepository = new EmpresaRepository(db);
const perfilCandidatoRepository = new PerfilCandidatoRepository(db);
const vagaRepository = new VagaRepository(db);
const candidaturaRepository = new CandidaturaRepository(db);

// 2. Services
const usuarioService = new UsuarioService(
    usuarioRepository,
    autenticacaoRepository
);

const empresaService = new EmpresaService(
    empresaRepository,
    usuarioRepository
);

const perfilCandidatoService = new PerfilCandidatoService(
    perfilCandidatoRepository,
    usuarioRepository
);

const vagaService = new VagaService(
    vagaRepository,
    empresaRepository
);

const candidaturaService = new CandidaturaService(
    candidaturaRepository,
    usuarioRepository,
    perfilCandidatoRepository,
    vagaRepository,
    empresaRepository
);

// 3. Controllers
const usuarioController = new UsuarioController(usuarioService);
const empresaController = new EmpresaController(empresaService);

const perfilCandidatoController = new PerfilCandidatoController(
    perfilCandidatoService
);

const vagaController = new VagaController(
    vagaService,
    empresaRepository
);

const candidaturaController = new CandidaturaController(
    candidaturaService
);

// 4. Middlewares de autenticação e autorização
const autenticar = criarAutenticacaoMiddleware(
    auth,
    usuarioRepository
);

const autorizar = autorizarTipos;

// 5. Rotas da API
app.use(
    "/api/usuarios",
    UsuarioRoutes(usuarioController, autenticar, autorizar)
);

app.use(
    "/api/empresas",
    EmpresaRoutes(empresaController, autenticar, autorizar)
);

app.use(
    "/api/perfis-candidatos",
    PerfilCandidatoRoutes(perfilCandidatoController, autenticar, autorizar)
);

app.use(
    "/api/vagas",
    VagaRoutes(vagaController, autenticar, autorizar)
);

app.use(
    "/api/candidaturas",
    CandidaturaRoutes(candidaturaController, autenticar, autorizar)
);

// 6. Arquivos públicos do frontend
const frontendPath = path.join(__dirname, "..");

// Disponibiliza somente os arquivos públicos de assets
app.use(
    "/assets",
    express.static(path.join(frontendPath, "assets"))
);

// Página inicial
app.get(["/", "/index.html"], (req, res) => {
    res.sendFile(path.join(frontendPath, "index.html"));
});

// Demais páginas públicas
app.get(
    ["/login.html", "/painel.html", "/sobre.html", "/vagas.html"],
    (req, res) => {
        res.sendFile(path.join(frontendPath, req.path));
    }
);

// 7. Rota para endereços inexistentes
app.use((req, res) => {
    res.status(404).json({
        mensagem: "Rota não encontrada."
    });
});

// Inicialização
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor WorkIN rodando na porta ${PORT}`);
});
