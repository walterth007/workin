import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyAY_6TXyUmHQHhgfXK-tmg_nXTxS_lxkJs",
    authDomain: "workin-plataforma.firebaseapp.com",
    projectId: "workin-plataforma",
    storageBucket: "workin-plataforma.firebasestorage.app",
    messagingSenderId: "438293436564",
    appId: "1:438293436564:web:5254a05b240f21629f7c81"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);