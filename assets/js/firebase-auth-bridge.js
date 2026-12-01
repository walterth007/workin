import { auth } from "./firebase-config.js";

import {
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

window.WorkIN = window.WorkIN || {};

window.WorkIN.firebaseAuth = {
    async login(email, senha) {
        const credencial = await signInWithEmailAndPassword(
            auth,
            email,
            senha
        );

        return credencial.user;
    },

    async obterToken() {
        const usuario = auth.currentUser;

        if (!usuario) {
            throw new Error("Nenhum usuário autenticado no Firebase.");
        }

        return await usuario.getIdToken();
    },

    async logout() {
        await signOut(auth);
    }
};