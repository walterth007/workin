
const express = require("express");

module.exports = (perfilCandidatoController, autenticar, autorizar) => {
    const router = express.Router();

    // Apenas candidatos autenticados podem criar seus perfis
    router.post(
        "/",
        autenticar,
        autorizar("candidato"),
        perfilCandidatoController.criar
    );

    // Consultar o próprio perfil
    router.get(
        "/meu-perfil",
        autenticar,
        autorizar("candidato"),
        perfilCandidatoController.buscarMeuPerfil
    );

    // Atualizar o próprio perfil
    router.put(
        "/meu-perfil",
        autenticar,
        autorizar("candidato"),
        perfilCandidatoController.atualizarMeuPerfil
    );

    // Excluir o próprio perfil
    router.delete(
        "/meu-perfil",
        autenticar,
        autorizar("candidato"),
        perfilCandidatoController.excluirMeuPerfil
    );

    return router;
};
