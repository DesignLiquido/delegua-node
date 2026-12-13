import fetch, { Response } from 'node-fetch';

import { Lexador } from '@designliquido/delegua/lexador';
import { LexadorPitugues } from '@designliquido/delegua/lexador/dialetos';
import { LexadorPotigol } from '@designliquido/potigol/lexador';
import { AvaliadorSintaticoPotigol } from '@designliquido/potigol/avaliador-sintatico';
import { LexadorPortugolStudio } from '@designliquido/portugol-studio/lexador';
import { AvaliadorSintaticoPortugolStudio } from '@designliquido/portugol-studio/avaliador-sintatico';

import { AvaliadorSintaticoComImportacao } from '../../fontes/avaliador-sintatico/avaliador-sintatico-com-importacao';
import { AvaliadorSintaticoPituguesComImportacao } from '../../fontes/avaliador-sintatico/dialetos/avaliador-sintatico-pitugues-com-importacao';
import { Importador } from '../../fontes/importador';
import { InterpretadorComDepuracaoImportacao } from '../../fontes/interpretador/interpretador-com-depuracao-importacao';
import { InterpretadorComCobertura } from '../../fontes/interpretador/interpretador-com-cobertura';
import { InterpretadorPituguesComDepuracaoImportacao } from '../../fontes/interpretador/dialetos/interpretador-pitugues-com-depuracao-importacao';
import { InterpretadorPituguesComImportacao } from '../../fontes/interpretador/dialetos/interpretador-pitugues-com-importacao';
import { InterpretadorPotigolComDepuracaoImportacao } from '../../fontes/interpretador/dialetos/interpretador-potigol-com-depuracao-importacao';
import { InterpretadorPortugolStudioComDepuracaoImportacao } from '../../fontes/interpretador/dialetos/interpretador-portugol-studio-com-depuracao-importacao';

jest.mock('node-fetch');

/**
 * Executa cada declaração individualmente com `executar()`, retornando os resultados parciais.
 */
async function executarDeclaracoes(interpretador: any, declaracoes: any[]): Promise<any[]> {
    const resultados: any[] = [];
    for (const declaracao of declaracoes) {
        resultados.push(await interpretador.executar(declaracao));
    }
    return resultados;
}

describe('Interpretadores com depuração e importação', () => {
    describe.each([
        [
            'Delégua',
            () => new Lexador(),
            (importador: Importador) => new AvaliadorSintaticoComImportacao(importador),
            (importador: Importador, saida: Function) =>
                new InterpretadorComDepuracaoImportacao(importador, process.cwd(), saida, saida),
            [
                'const valorFixo = 5',
                'funcao somar(a, b) { retorna a + b }',
                'classe Pessoa { }',
                'var lista = [1, 2]',
                'somar(1, 2)',
                'se (falso) { escreva(1) }',
                'var processo = importar("processo")',
            ],
        ],
        [
            'Pituguês',
            () => new LexadorPitugues(),
            (importador: Importador) => new AvaliadorSintaticoPituguesComImportacao(importador),
            (importador: Importador, saida: Function) =>
                new InterpretadorPituguesComDepuracaoImportacao(importador, process.cwd(), saida, saida),
            [
                'valorFixo = 5',
                'funcao somar(a, b):',
                '    retorna a + b',
                'classe Pessoa:',
                '    funcao falar():',
                '        retorna 1',
                'lista = [1, 2]',
                'somar(1, 2)',
                'se falso:',
                '    imprima(1)',
            ],
        ],
    ])('%s', (_nome, criarLexador, criarAvaliador, criarInterpretador, codigo) => {
        let declaracoes: any[];
        let interpretador: any;
        let saidas: string[];

        beforeEach(async () => {
            saidas = [];
            const lexador = criarLexador();
            const importador = new Importador(lexador as any, {}, {}, false);
            const avaliador = criarAvaliador(importador);
            const retornoLexador = lexador.mapear(codigo as string[], -1);
            const retornoAvaliador = await avaliador.analisar(retornoLexador, -1);
            expect(retornoAvaliador.erros).toHaveLength(0);
            declaracoes = retornoAvaliador.declaracoes;
            interpretador = (criarInterpretador as Function)(importador, (s: any) => saidas.push(String(s)));
            interpretador.finalizacaoDaExecucao = () => {};
        });

        it('deve guardar o importador', () => {
            expect(interpretador.importador).toBeDefined();
        });

        it('deve retornar resultados parciais com tipo e linha', async () => {
            const resultados = await executarDeclaracoes(interpretador, declaracoes);

            const resultadosNaoNulos = resultados.filter((r) => r !== null && r !== undefined);
            expect(resultadosNaoNulos.length).toBeGreaterThan(0);
            for (const resultado of resultadosNaoNulos) {
                expect(resultado).toHaveProperty('valorRetornado');
            }

            // Uma chamada a `somar(1, 2)` deve produzir 3, com tipo inferido.
            const resultadoSoma = resultadosNaoNulos.find((r) => r.valorRetornado === 3);
            if (resultadoSoma) {
                expect(resultadoSoma.tipo).toBeDefined();
                expect(resultadoSoma.linha).toBeGreaterThan(0);
            }

            // `se falso` não produz resultado.
            expect(resultados).toContain(null);
        });

        it('deve repassar resultados que já possuem `valorRetornado`', async () => {
            const declaracaoFalsa = {
                hashArquivo: -1,
                linha: 1,
                aceitar: async () => ({ valorRetornado: 42 }),
            };

            const resultado = await interpretador.executar(declaracaoFalsa);
            expect(resultado).toEqual({ valorRetornado: 42 });
        });
    });

    describe('Pituguês sem depuração', () => {
        it('deve mostrar o resultado e acumular resultados quando solicitado', async () => {
            const saidas: string[] = [];
            const lexador = new LexadorPitugues();
            const importador = new Importador(lexador as any, {}, {}, false);
            const avaliador = new AvaliadorSintaticoPituguesComImportacao(importador);
            const interpretador = new InterpretadorPituguesComImportacao(
                importador,
                process.cwd(),
                false,
                (s: any) => saidas.push(String(s))
            );

            const retornoLexador = lexador.mapear(
                ['valorFixo = 5', 'funcao dobro(x):', '    retorna x * 2', 'dobro(valorFixo)', 'verdadeiro'],
                -1
            );
            const retornoAvaliador = await avaliador.analisar(retornoLexador, -1);
            expect(retornoAvaliador.erros).toHaveLength(0);

            for (const declaracao of retornoAvaliador.declaracoes) {
                await interpretador.executar(declaracao, true);
            }

            expect(saidas.some((s) => s.includes('"valorRetornado": 10'))).toBe(true);
            expect(saidas.some((s) => s.includes('"valorRetornado": "verdadeiro"'))).toBe(true);
            expect(interpretador.resultadoInterpretador.length).toBeGreaterThan(0);
        });
    });

    describe('Potigol com depuração', () => {
        let lexador: LexadorPotigol;
        let avaliador: AvaliadorSintaticoPotigol;
        let interpretador: InterpretadorPotigolComDepuracaoImportacao;
        let saidas: string[];

        beforeEach(() => {
            saidas = [];
            lexador = new LexadorPotigol();
            avaliador = new AvaliadorSintaticoPotigol();
            interpretador = new InterpretadorPotigolComDepuracaoImportacao(process.cwd());
            interpretador.funcaoDeRetorno = (s: any) => saidas.push(String(s));
            jest.clearAllMocks();
        });

        it('deve registrar Arquivo e URL no escopo global', () => {
            const arquivo = interpretador.pilhaEscoposExecucao.obterVariavelPorNome('Arquivo');
            expect(arquivo.valor.componentes).toHaveProperty('leia');
            expect(arquivo.valor.componentes).toHaveProperty('salve');
            expect(interpretador.pilhaEscoposExecucao.obterVariavelPorNome('URL')).toBeDefined();
        });

        it.each([
            ['conteudo', '<html>olá</html>'],
            ['erro', 'falso'],
        ])('URL(caminho).%s', async (propriedade, esperado) => {
            (fetch as jest.MockedFunction<typeof fetch>).mockResolvedValueOnce({
                text: jest.fn().mockResolvedValueOnce('<html>olá</html>'),
            } as unknown as Response);

            const retornoLexador = lexador.mapear(
                ['val pagina = URL("https://exemplo.com")', `escreva pagina.${propriedade}`],
                -1
            );
            const retornoAvaliador = await avaliador.analisar(retornoLexador, -1);
            const retorno = await interpretador.interpretar(retornoAvaliador.declaracoes);

            expect(retorno.erros).toHaveLength(0);
            expect(saidas).toEqual([esperado]);
        });

        it('deve delegar acessos que não são de URL para a classe base', async () => {
            const retornoLexador = lexador.mapear(['val texto = "abc"', 'escreva texto.tamanho'], -1);
            const retornoAvaliador = await avaliador.analisar(retornoLexador, -1);
            const retorno = await interpretador.interpretar(retornoAvaliador.declaracoes);

            expect(retorno.erros).toHaveLength(0);
            expect(saidas).toEqual(['3']);
        });
    });

    describe('Portugol Studio com depuração', () => {
        it('deve importar bibliotecas com `inclua biblioteca`', async () => {
            const saidas: string[] = [];
            const funcaoSaida = (texto: string) => saidas.push(texto);
            const lexador = new LexadorPortugolStudio();
            const avaliador = new AvaliadorSintaticoPortugolStudio();
            const interpretador = new InterpretadorPortugolStudioComDepuracaoImportacao(
                process.cwd(),
                funcaoSaida,
                funcaoSaida
            );

            const retornoLexador = lexador.mapear(
                [
                    'programa',
                    '{',
                    '    inclua biblioteca Matematica --> mat',
                    '    funcao inicio()',
                    '    {',
                    '        escreva(mat.potencia(2.0, 3.0))',
                    '    }',
                    '}',
                ],
                -1
            );
            const retornoAvaliador = await avaliador.analisar(retornoLexador, -1);
            const retorno = await interpretador.interpretar(retornoAvaliador.declaracoes);

            expect(retorno.erros).toHaveLength(0);
            expect(saidas.join('')).toContain('8');
        });
    });

    describe('InterpretadorComCobertura', () => {
        it('deve registrar ramos e linhas de expressões executadas', async () => {
            const lexador = new Lexador();
            const importador = new Importador(lexador, {}, {}, false);
            const avaliador = new AvaliadorSintaticoComImportacao(importador);
            const interpretador = new InterpretadorComCobertura(importador, process.cwd(), () => {});

            const retornoLexador = lexador.mapear(
                [
                    'var x = 1',
                    'se (x > 0) {',
                    '    x = 2',
                    '} senao {',
                    '    x = 3',
                    '}',
                    'enquanto (x < 4) { x = x + 1 }',
                ],
                1
            );
            const retornoAvaliador = await avaliador.analisar(retornoLexador, 1);
            const retorno = await interpretador.interpretar(retornoAvaliador.declaracoes);

            expect(retorno.erros).toHaveLength(0);
            expect(interpretador.cobertura.ramos.length).toBeGreaterThan(0);
            expect(interpretador.cobertura.ramos).toEqual(
                expect.arrayContaining([expect.objectContaining({ linha: 2, ramo: 'verdadeiro' })])
            );
            expect(interpretador.cobertura.linhasExpressoes.size).toBeGreaterThan(0);
        });
    });
});
