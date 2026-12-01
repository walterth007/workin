
const express = require("express");

module.exports = (usuarioController, autenticar, autorizar) => {
    const router = express.Router();

    // Cadastro público de usuários
    router.post("/", usuarioController.criar);

    // Apenas administradores podem listar usuários
    router.get(
        "/",
        autenticar,
        autorizar("administrador"),
        usuarioController.listarTodos
    );

    // Apenas administradores podem consultar usuários por ID
    router.get(
        "/:id",
        autenticar,
        autorizar("administrador"),
        usuarioController.buscarPorId
    );

    return router;
};
