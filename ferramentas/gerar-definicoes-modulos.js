#!/usr/bin/env node
// Gera `definicoes-modulos.json` (raiz do repositório) com as assinaturas dos módulos embutidos
// (`fontes/bibliotecas/definicoes-embutidas.ts`) e das bibliotecas npm de Delégua que têm
// `delegua-modulo`. O arquivo é publicado com o pacote e lido por editores (`delegua-lsp`).
// Nunca edite o JSON à mão: um teste unitário compara o arquivo com o gerado.
//
// Uso: yarn gerar-definicoes-modulos   (também executado por `yarn empacotar`)
const fs = require('fs');
const path = require('path');

require('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'commonjs' } });

const raiz = path.resolve(__dirname, '..');
const { ARQUIVO_DEFINICOES_MODULOS, gerarDefinicoesModulos } = require(path.join(raiz, 'fontes', 'bibliotecas', 'publicacao-definicoes.ts'));

const { json, bibliotecasSemDefinicoes } = gerarDefinicoesModulos();
fs.writeFileSync(path.join(raiz, ARQUIVO_DEFINICOES_MODULOS), json);
console.log(`${ARQUIVO_DEFINICOES_MODULOS} gerado.`);
if (bibliotecasSemDefinicoes.length) {
    console.log(`Bibliotecas sem delegua-modulo (não publicadas): ${bibliotecasSemDefinicoes.join(', ')}.`);
}
// Bibliotecas carregadas para ler os manifestos podem manter o processo ativo.
process.exit(0);
