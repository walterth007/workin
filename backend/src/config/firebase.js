
const path = require("path");

const { initializeApp, cert, getApps } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

// Caminho da credencial privada
const caminhoCredencial = path.join(
    __dirname,
    "../../credentials/workin-firebase-admin.json"
);

// Inicializa o Firebase
const app = getApps().length
    ? getApps()[0]
    : initializeApp({
        credential: cert(require(caminhoCredencial))
    });

// Serviços do Firebase
const db = getFirestore(app);
const auth = getAuth(app);

// Exporta os recursos
module.exports = {
    app,
    db,
    auth
};
