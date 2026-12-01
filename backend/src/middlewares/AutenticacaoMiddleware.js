function criarAutenticacaoMiddleware(auth, usuarioRepository) {
    return async (req, res, next) => {
        try {
            const cabecalho = req.headers.authorization;

            if (!cabecalho || !cabecalho.startsWith("Bearer ")) {
                return res.status(401).json({
                    mensagem: "Token de autenticação não informado."
                });
            }

            const token = cabecalho.split(" ")[1];

            if (!token) {
                return res.status(401).json({
                    mensagem: "Token de autenticação inválido."
                });
            }

            // Verifica o token no Firebase Authentication
            const dadosToken = await auth.verifyIdToken(token, true);

            // Busca o perfil correspondente no Firestore
            const usuario = await usuarioRepository.buscarPorId(
                dadosToken.uid
            );

            if (!usuario) {
                return res.status(401).json({
                    mensagem: "Usuário não encontrado."
                });
            }

            if (!usuario.ativo) {
                return res.status(403).json({
                    mensagem: "Usuário desativado."
                });
            }

            // Disponibiliza o usuário autenticado para os próximos componentes
            req.usuario = {
                ...usuario,
                id: dadosToken.uid,
                uid: dadosToken.uid
            };

            next();

        } catch (erro) {
            return res.status(401).json({
                mensagem: "Não autorizado. Token inválido ou expirado."
            });
        }
    };
}

module.exports = criarAutenticacaoMiddleware;
