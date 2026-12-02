
const express = require("express");

module.exports = (empresaController, autenticar, autorizar) => {
    const router = express.Router();

    // Apenas empresas autenticadas podem criar seu perfil
    router.post(
        "/",
        autenticar,
        autorizar("empresa"),
        empresaController.criar
    );

    // Apenas administradores podem consultar empresas pendentes
    router.get(
        "/pendentes",
        autenticar,
        autorizar("administrador"),
        empresaController.listarPendentes
    );

    router.get(
    "/",
    empresaController.listarAprovadas
);

    // Usuários autenticados podem consultar um perfil de empresa
    router.get(
        "/:id",
        autenticar,
        empresaController.buscarPorId
    );

    // Apenas administradores podem aprovar ou rejeitar empresas
    router.patch(
        "/:id/aprovar",
        autenticar,
        autorizar("administrador"),
        empresaController.aprovar
    );

    router.patch(
        "/:id/rejeitar",
        autenticar,
        autorizar("administrador"),
        empresaController.rejeitar
    );

    return router;
};
