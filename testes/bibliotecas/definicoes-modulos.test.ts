import * as fs from 'fs';
import * as path from 'path';

import { FuncaoPadrao } from '@designliquido/delegua/interpretador/estruturas';

import { criarModuloArgumentos } from '../../fontes/bibliotecas/argumentos';
import { definicoesModulosEmbutidos } from '../../fontes/bibliotecas/definicoes-embutidas';
import { criarModuloMemoria } from '../../fontes/bibliotecas/memoria';
import { criarModuloProcesso } from '../../fontes/bibliotecas/processo';
import {
    ARQUIVO_DEFINICOES_MODULOS,
    gerarDefinicoesModulos,
    publicarManifesto,
} from '../../fontes/bibliotecas/publicacao-definicoes';
import { criarModuloRede } from '../../fontes/bibliotecas/rede';

const raiz = path.resolve(__dirname, '..', '..');

describe('Definições de módulos', () => {
    describe('módulos embutidos correspondem às realizações', () => {
        const modulos = {
            argumentos: criarModuloArgumentos(['--saida', 'a.txt']),
            processo: criarModuloProcesso(),
            rede: criarModuloRede(),
            memoria: criarModuloMemoria(),
        };

        it('há definição para cada módulo embutido', () => {
            expect(Object.keys(definicoesModulosEmbutidos).sort()).toEqual(Object.keys(modulos).sort());
        });

        describe.each(Object.entries(modulos))('%s', (nome, modulo) => {
            const definicao = definicoesModulosEmbutidos[nome];

            it('mesmos membros', () => {
                expect(Object.keys(definicao.membros).sort()).toEqual(Object.keys(modulo.componentes).sort());
            });

            it('mesmas aridades, e valores marcados como tais', () => {
                for (const [membro, componente] of Object.entries(modulo.componentes)) {
                    const membroDefinido = definicao.membros[membro];
                    if (componente instanceof FuncaoPadrao) {
                        expect({ membro, aridade: componente.valorAridade }).toEqual({
                            membro,
                            aridade: membroDefinido.argumentos.length,
                        });
                        expect(membroDefinido.ehValor).toBeFalsy();
                    } else {
                        expect({ membro, ehValor: membroDefinido.ehValor }).toEqual({ membro, ehValor: true });
                    }
                }
            });
        });
    });

    describe('publicação', () => {
        it('definicoes-modulos.json está atualizado (gere com `yarn gerar-definicoes-modulos`)', () => {
            const publicado = fs.readFileSync(path.join(raiz, ARQUIVO_DEFINICOES_MODULOS), 'utf-8');
            expect(publicado.replace(/\r\n/g, '\n')).toBe(gerarDefinicoesModulos().json);
        });

        it('package.json referencia o arquivo publicado', () => {
            const pacote = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf-8'));
            expect(pacote.delegua?.definicoesModulos).toBe(`./${ARQUIVO_DEFINICOES_MODULOS}`);
        });

        it('publica módulos embutidos e bibliotecas npm, com tipos de Delégua', () => {
            const publicado = JSON.parse(gerarDefinicoesModulos().json);
            expect(publicado.versaoFormato).toBe(1);
            expect(publicado.realizacao).toBe('node');
            expect(publicado.modulos.rede.membros.codificarComponenteUrl).toEqual({
                argumentos: [{ nome: 'texto', tipo: 'texto' }],
                tipoRetorno: 'texto',
                documentacao: expect.stringContaining('componente de URL'),
            });
            expect(publicado.modulos.argumentos.membros.quantidade.ehValor).toBe(true);
            expect(publicado.modulos.criptografia.membros.md5.argumentos).toEqual([{ nome: 'texto', tipo: 'texto' }]);
            expect(publicado.modulos.arquivos.classes.Arquivo.metodos.escrever.argumentos).toEqual([
                { nome: 'conteudo', tipo: 'texto' },
            ]);
            expect(Object.keys(publicado.modulos)).toEqual(Object.keys(publicado.modulos).sort());
        });

        it('converte o manifesto delegua-modulo de uma biblioteca', () => {
            class Arquivo {}
            const publicado = publicarManifesto({
                dobro: {
                    tipoRetorno: 'numero',
                    funcao: () => 0,
                    argumentos: [{ nome: 'valor', tipo: 'numero' }],
                    documentacao: 'O dobro.',
                    exemploCodigo: 'm.dobro(2)',
                },
                Arquivo: {
                    implementacao: Arquivo,
                    propriedades: { caminho: 'texto' },
                    metodos: { ler: { tipoRetorno: 'texto', argumentos: [] } },
                },
                Singular: { objeto: {} },
            });
            expect(publicado).toEqual({
                membros: {
                    dobro: {
                        argumentos: [{ nome: 'valor', tipo: 'número' }],
                        tipoRetorno: 'número',
                        documentacao: 'O dobro.',
                    },
                },
                classes: {
                    Arquivo: {
                        propriedades: { caminho: { tipo: 'texto' } },
                        metodos: { ler: { argumentos: [], tipoRetorno: 'texto' } },
                    },
                },
            });
        });

        it('publica os tipos e argumentos declarados para publicação, no lugar dos do node', () => {
            const publicado = publicarManifesto({
                abrir: {
                    tipoRetorno: 'Arquivo',
                    tipoRetornoPublicado: 'opaco:arquivo',
                    funcao: () => 0,
                    argumentos: [{ nome: 'arquivo', tipo: 'Arquivo', tipoPublicado: 'opaco:arquivo' }],
                },
                cifrar: {
                    tipoRetorno: 'qualquer',
                    funcao: () => 0,
                    argumentos: [{ nome: 'texto', tipo: 'texto' }],
                    argumentosPublicados: [
                        { nome: 'texto', tipo: 'texto' },
                        { nome: 'chave', tipo: 'texto' },
                    ],
                },
            });
            expect(publicado.membros).toEqual({
                abrir: { argumentos: [{ nome: 'arquivo', tipo: 'opaco:arquivo' }], tipoRetorno: 'opaco:arquivo' },
                cifrar: {
                    argumentos: [
                        { nome: 'texto', tipo: 'texto' },
                        { nome: 'chave', tipo: 'texto' },
                    ],
                    tipoRetorno: 'qualquer',
                },
            });
        });
    });
});
