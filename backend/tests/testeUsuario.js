
const Usuario = require("../src/models/Usuario");

const candidato = new Usuario({
    id: "uid_teste_123",
    nome: "Walter",
    email: "WALTER@EMAIL.COM",
    tipo: Usuario.TIPOS.CANDIDATO
});

console.log("USUÁRIO CRIADO:");
console.log(candidato);

console.log("\nVERIFICAÇÕES:");
console.log("ID:", candidato.id);
console.log("E-mail normalizado:", candidato.email);
console.log("Tipo:", candidato.tipo);
console.log("Possui senhaHash?", "senhaHash" in candidato);
