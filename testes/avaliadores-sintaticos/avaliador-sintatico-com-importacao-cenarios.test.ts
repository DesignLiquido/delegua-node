import * as caminho from 'path';
import * as os from 'os';
import * as sistemaArquivos from 'fs';

import { Lexador } from '@designliquido/delegua/lexador';
import { Const } from '@designliquido/delegua/declaracoes';
import { FuncaoPadrao } from '@designliquido/delegua/interpretador/estruturas';

import { AvaliadorSintaticoComImportacao } from '../../fontes/avaliador-sintatico/avaliador-sintatico-com-importacao';
import { Importador } from '../../fontes/importador';
import { ClasseDeModulo } from '../../fontes/interpretador/estruturas';
import { ImportarBiblioteca } from '../../fontes/construtos';

describe('Avaliador Sintático com Importação: cenários adicionais', () => {
    let lexador: Lexador;
    let avaliadorSintatico: AvaliadorSintaticoComImportacao;
    let diretorioTemporario: string;
    let caminhoModulo: string;

    const analisar = async (linhas: string[]) => {
        const retornoLexador = lexador.mapear(linhas, -1);
        return avaliadorSintatico.analisar(retornoLexador, -1);
    };

    beforeAll(() => {
        diretorioTemporario = sistemaArquivos.mkdtempSync(caminho.join(os.tmpdir(), 'avaliador-importacao-'));
        caminhoModulo = caminho.join(diretorioTemporario, 'modulo.delegua').replace(/\\/g, '/');
        sistemaArquivos.writeFileSync(
            caminhoModulo,
            [
                '// Módulo de testes',
                'classe Animal { }',
                'const PI: número = 3.14',
                'funcao dobro(x: número): número { retorna x * 2 }',
                'var contador: número = 0',
                'escreva("efeito colateral")',
            ].join('\n'),
            'utf8'
        );
    });

    afterAll(() => {
        sistemaArquivos.rmSync(diretorioTemporario, { recursive: true, force: true });
    });

    beforeEach(() => {
        lexador = new Lexador();
        const importador = new Importador(lexador, {}, {}, false);
        avaliadorSintatico = new AvaliadorSintaticoComImportacao(importador);
    });

    describe('criarComponenteDeClasse', () => {
        it('deve montar métodos, propriedades e classes aninhadas', () => {
            const funcaoMetodo = new FuncaoPadrao(1, (x: any) => x);
            funcaoMetodo.tipoRetorno = 'texto';
            funcaoMetodo.argumentos = [{ nome: 'x', tipo: 'número' }] as any;

            const classeInterna = new ClasseDeModulo('Interna', 'teste', class Interna {}, {}, { valor: 'número' });
            const classeOutraInterna = new ClasseDeModulo('OutraInterna', 'teste', class OutraInterna {}, {}, {});

            const classe = {
                metodos: {
                    metodoPadrao: funcaoMetodo,
                    metodoClasse: classeInterna,
                    metodoGenerico: { tipoRetorno: 'lógico' },
                    metodoSemTipo: null,
                },
                propriedades: {
                    propriedadeClasse: classeOutraInterna,
                    propriedadeTexto: 'texto',
                    propriedadeDescritor: { tipo: 'número' },
                    propriedadeDesconhecida: 10,
                },
            };

            const avaliador = avaliadorSintatico as any;
            avaliador.primitivasConhecidas['teste'] = {};
            const componente = avaliador.criarComponenteDeClasse('teste', 'Principal', classe);

            expect(componente.nome).toBe('Principal');
            const porNome = Object.fromEntries(componente.subElementos.map((e: any) => [e.nome, e]));

            expect(porNome['metodoPadrao'].tipo).toBe('texto');
            expect(porNome['metodoPadrao'].subElementos).toHaveLength(1);
            expect(porNome['metodoPadrao'].subElementos[0].nome).toBe('x');
            expect(porNome['metodoClasse'].nome).toBe('metodoClasse');
            expect(porNome['metodoGenerico'].tipo).toBe('lógico');
            expect(porNome['metodoSemTipo'].tipo).toBe('qualquer');
            expect(porNome['propriedadeTexto'].tipo).toBe('texto');
            expect(porNome['propriedadeDescritor'].tipo).toBe('número');
            expect(porNome['propriedadeDesconhecida'].tipo).toBe('qualquer');

            // Classes aninhadas são registradas também como primitivas do módulo.
            expect(avaliador.primitivasConhecidas['teste']).toHaveProperty('metodoClasse');
            expect(avaliador.primitivasConhecidas['teste']).toHaveProperty('propriedadeClasse');
        });

        it('deve aceitar classe sem métodos nem propriedades', () => {
            const componente = (avaliadorSintatico as any).criarComponenteDeClasse('teste', 'Vazia', {});
            expect(componente.subElementos).toHaveLength(0);
        });
    });

    describe('Bibliotecas Node com classes', () => {
        it('deve registrar classes de bibliotecas como tipos conhecidos', async () => {
            const retorno = await analisar(['importar tudo como imagens de "imagens"']);

            expect(retorno.erros).toHaveLength(0);
            expect(retorno.declaracoes).toHaveLength(1);
            const declaracao = retorno.declaracoes[0] as Const;
            expect(declaracao).toBeInstanceOf(Const);
            expect(declaracao.inicializador).toBeInstanceOf(ImportarBiblioteca);
            expect((avaliadorSintatico as any).tiposDefinidosPorBibliotecas).toHaveProperty('ImagemPPM');
        });
    });

    describe('Módulo embutido `testes`', () => {
        it('deve deixar `importar tudo` de `testes` para o interpretador', async () => {
            const retorno = await analisar(['importar tudo como t de "testes"']);
            expect(retorno.erros).toHaveLength(0);
            expect(retorno.declaracoes).toHaveLength(1);
            expect(retorno.declaracoes[0]).not.toBeInstanceOf(Const);
        });

        it('deve registrar elementos desestruturados de `testes` como `qualquer`', async () => {
            const retorno = await analisar(['importar { descrever, esperar } de "testes"']);
            expect(retorno.erros).toHaveLength(0);
            expect(retorno.declaracoes).toHaveLength(1);
        });
    });

    describe('Importação desestruturada', () => {
        it('deve importar funções de biblioteca Node com tipos conhecidos', async () => {
            const retorno = await analisar([
                'importar { raizQuadrada, elementoInexistente } de "matematica"',
                'escreva(raizQuadrada(4))',
            ]);

            expect(retorno.erros).toHaveLength(0);
            // Construto do módulo + duas constantes + escreva.
            expect(retorno.declaracoes.length).toBeGreaterThanOrEqual(4);
        });

        it('deve importar classe, constante, função e variável de arquivo .delegua', async () => {
            const aviso = jest.spyOn(console, 'warn').mockImplementation(() => {});
            try {
                const retorno = await analisar([
                    `importar { Animal, PI, dobro, contador } de "${caminhoModulo}"`,
                ]);

                expect(retorno.erros).toHaveLength(0);
                // Constante reservada do módulo + uma constante por elemento.
                expect(retorno.declaracoes).toHaveLength(5);
                const tipos = (retorno.declaracoes as Const[]).slice(1).map((d) => d.tipo);
                expect(tipos[0]).toBe('Animal');
            } finally {
                aviso.mockRestore();
            }
        });

        it('deve acusar erro para elemento inexistente no módulo', async () => {
            const aviso = jest.spyOn(console, 'warn').mockImplementation(() => {});
            try {
                const retorno = await analisar([`importar { naoExiste } de "${caminhoModulo}"`]);

                expect(retorno.erros.length).toBeGreaterThan(0);
                expect(retorno.erros[0].message).toContain("O elemento 'naoExiste' não foi encontrado no módulo importado.");
                expect(aviso).toHaveBeenCalledWith(expect.stringContaining('Declaração de tipo desconhecido'));
            } finally {
                aviso.mockRestore();
            }
        });
    });

    describe('Declaração `tendo ... como`', () => {
        it('deve inferir tipo a partir de chamada de função', async () => {
            const retorno = await analisar([
                'funcao criar(): texto { retorna "a" }',
                'tendo criar() como recurso {',
                '    escreva(recurso)',
                '}',
            ]);
            expect(retorno.erros).toHaveLength(0);
        });

        it('deve inferir tipo a partir de chamada de método', async () => {
            const retorno = await analisar([
                'var lista = [1, 2, 3]',
                'tendo lista.inverter() como invertida {',
                '    escreva(invertida)',
                '}',
            ]);
            expect(retorno.erros).toHaveLength(0);
        });

        it('deve aceitar expressão que não é chamada', async () => {
            const retorno = await analisar(['tendo 1 + 1 como dois {', '    escreva(dois)', '}']);
            expect(retorno.erros).toHaveLength(0);
        });
    });

    describe('ajuda()', () => {
        it('deve aceitar expressão complexa como argumento', async () => {
            const retorno = await analisar(['ajuda((1 + 2))']);
            expect(retorno.erros).toHaveLength(0);
            expect(retorno.declaracoes).toHaveLength(1);
        });
    });
});
