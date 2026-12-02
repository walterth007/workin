
const express = require("express");

module.exports = (candidaturaController, autenticar, autorizar) => {
    const router = express.Router();

    // Apenas candidatos autenticados podem se candidatar
    router.post(
        "/",
        autenticar,
        autorizar("candidato"),
        candidaturaController.criar
    );

    // Candidato consulta suas próprias candidaturas
    router.get(
        "/minhas-candidaturas",
        autenticar,
        autorizar("candidato"),
        candidaturaController.listarMinhas
    );

    // Empresas consultam candidaturas recebidas para uma vaga
    router.get(
        "/vaga/:vagaId",
        autenticar,
        autorizar("empresa"),
        candidaturaController.listarDaVaga
    );

    // Empresas atualizam o status das candidaturas
    router.patch(
        "/:id/status",
        autenticar,
        autorizar("empresa"),
        candidaturaController.atualizarStatus
    );

    // Candidatos podem cancelar suas próprias candidaturas
    router.patch(
        "/:id/cancelar",
        autenticar,
        autorizar("candidato"),
        candidaturaController.cancelar
    );
// Apenas administradores podem consultar todas as candidaturas
router.get(
    "/todas",
    autenticar,
    autorizar("administrador"),
    candidaturaController.listarTodas
);
    return router;
};
