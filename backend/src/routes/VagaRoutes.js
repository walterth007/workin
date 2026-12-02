
const express = require("express");

module.exports = (vagaController, autenticar, autorizar) => {
    const router = express.Router();

    // Qualquer pessoa pode consultar vagas abertas
    router.get("/", vagaController.listarAbertas);

    // Apenas empresas autenticadas podem consultar suas vagas
    router.get(
        "/minhas-vagas",
        autenticar,
        autorizar("empresa"),
        vagaController.listarPorEmpresa
    );

    router.get(
    "/todas",
    autenticar,
    autorizar("administrador"),
    vagaController.listarTodas
);
    // Qualquer pessoa pode consultar uma vaga específica
    router.get("/:id", vagaController.buscarPorId);

    // Apenas empresas autenticadas podem criar vagas
    router.post(
        "/",
        autenticar,
        autorizar("empresa"),
        vagaController.criar
    );

    // Publicar uma vaga
    router.patch(
        "/:id/publicar",
        autenticar,
        autorizar("empresa"),
        vagaController.publicar
    );

    // Atualizar uma vaga
    router.put(
        "/:id",
        autenticar,
        autorizar("empresa"),
        vagaController.atualizar
    );

    // Pausar uma vaga
    router.patch(
        "/:id/pausar",
        autenticar,
        autorizar("empresa"),
        vagaController.pausar
    );

    // Encerrar uma vaga
    router.patch(
        "/:id/encerrar",
        autenticar,
        autorizar("empresa"),
        vagaController.encerrar
    );

    // Excluir uma vaga
    router.delete(
        "/:id",
        autenticar,
        autorizar("empresa"),
        vagaController.excluir
    );

    return router;
};
