import * as caminho from 'path';
import * as os from 'os';
import * as sistemaArquivos from 'fs';

import { PonteTempoExecucaoDepuracaoDelegua } from '../../../fontes/depuracao/dap/ponte-tempo-execucao-depuracao';

describe('PonteTempoExecucaoDepuracaoDelegua', () => {
    let diretorioTemporario: string;
    let caminhoPrograma: string;
    let ponte: PonteTempoExecucaoDepuracaoDelegua;

    const codigoPrograma = [
        'var a = 1',
        'var b = 2',
        'var c = a + b',
        'funcao somar(x, y) {',
        '    retorna x + y',
        '}',
        'var d = somar(a, b)',
        'var lista = [1, 2]',
    ].join('\n');

    beforeAll(() => {
        diretorioTemporario = sistemaArquivos.mkdtempSync(caminho.join(os.tmpdir(), 'ponte-depuracao-'));
        caminhoPrograma = caminho.join(diretorioTemporario, 'programa.delegua');
        sistemaArquivos.writeFileSync(caminhoPrograma, codigoPrograma, 'utf8');
    });

    afterAll(() => {
        sistemaArquivos.rmSync(diretorioTemporario, { recursive: true, force: true });
    });

    beforeEach(() => {
        ponte = new PonteTempoExecucaoDepuracaoDelegua('0.0.0-testes');
    });

    afterEach(async () => {
        await ponte.encerrarSessao();
    });

    describe('prepararLancamento', () => {
        it('deve rejeitar quando `program` não é informado', async () => {
            await expect(ponte.prepararLancamento()).rejects.toThrow('Argumento `program` e obrigatorio');
            await expect(ponte.prepararLancamento({ program: '   ' })).rejects.toThrow(
                'Argumento `program` e obrigatorio'
            );
        });

        it('deve rejeitar quando o arquivo do programa não existe', async () => {
            const caminhoInexistente = caminho.join(diretorioTemporario, 'inexistente.delegua');
            await expect(ponte.prepararLancamento({ program: caminhoInexistente })).rejects.toThrow(
                'Arquivo de programa nao encontrado'
            );
        });

        it('deve aceitar um programa existente com dialeto vazio', async () => {
            await expect(
                ponte.prepararLancamento({ program: caminhoPrograma, dialeto: '  ' })
            ).resolves.toBeUndefined();
        });
    });

    describe('definirPontosParada', () => {
        it('deve retornar lista vazia para arquivo inexistente', async () => {
            const resultado = await ponte.definirPontosParada(
                caminho.join(diretorioTemporario, 'nao-existe.delegua'),
                [1, 2]
            );
            expect(resultado).toEqual([]);
        });

        it('deve filtrar, ordenar e remover duplicatas das linhas', async () => {
            const resultado = await ponte.definirPontosParada(caminhoPrograma, [3, 0, -1, 2.5, 3, 1, 999]);
            expect(resultado).toEqual([1, 3]);
        });
    });

    describe('antes de iniciar a sessão', () => {
        it('deve rejeitar executarAtePrimeiroPontoParada sem launch', async () => {
            await expect(ponte.executarAtePrimeiroPontoParada()).rejects.toThrow(
                'launch deve ser executado antes de configurationDone.'
            );
        });

        it.each([
            ['obterThreads', (p: PonteTempoExecucaoDepuracaoDelegua) => p.obterThreads()],
            ['obterPilhaExecucao', (p: PonteTempoExecucaoDepuracaoDelegua) => p.obterPilhaExecucao(1)],
            ['obterEscopos', (p: PonteTempoExecucaoDepuracaoDelegua) => p.obterEscopos(1)],
            ['obterVariaveis', (p: PonteTempoExecucaoDepuracaoDelegua) => p.obterVariaveis(1)],
            ['continuar', (p: PonteTempoExecucaoDepuracaoDelegua) => p.continuar(1)],
            ['proximo', (p: PonteTempoExecucaoDepuracaoDelegua) => p.proximo(1)],
            ['adentrarEscopo', (p: PonteTempoExecucaoDepuracaoDelegua) => p.adentrarEscopo(1)],
            ['sairEscopo', (p: PonteTempoExecucaoDepuracaoDelegua) => p.sairEscopo(1)],
        ])('%s deve rejeitar sem sessão iniciada', async (_nome, operacao) => {
            await expect(operacao(ponte)).rejects.toThrow('Sessao de depuracao ainda nao foi iniciada');
        });

        it('encerrarSessao deve funcionar mesmo sem sessão', async () => {
            await expect(ponte.encerrarSessao()).resolves.toBeUndefined();
        });
    });

    describe('sem pontos de parada', () => {
        it('deve executar o programa até o fim e retornar nulo', async () => {
            await ponte.prepararLancamento({ program: caminhoPrograma });
            const parada = await ponte.executarAtePrimeiroPontoParada();

            expect(parada).toBeNull();
            expect(await ponte.obterThreads()).toEqual([{ id: 1, nome: 'thread-principal' }]);
        });
    });

    describe('com pontos de parada', () => {
        beforeEach(async () => {
            await ponte.prepararLancamento({ program: caminhoPrograma });
            await ponte.definirPontosParada(caminhoPrograma, [3, 7]);
            // Arquivo existente, mas que não foi aberto pelo núcleo: deve ser ignorado.
            await ponte.definirPontosParada(__filename, [1]);
        });

        it('deve parar no primeiro ponto de parada', async () => {
            const parada = await ponte.executarAtePrimeiroPontoParada();

            expect(parada).not.toBeNull();
            expect(parada.caminhoArquivo.toLowerCase()).toBe(caminhoPrograma.toLowerCase());
            expect(parada.linha).toBe(3);
        });

        it('deve retornar pilha, escopos e variáveis na parada', async () => {
            await ponte.executarAtePrimeiroPontoParada();

            expect(await ponte.obterPilhaExecucao(99)).toEqual([]);

            const quadros = await ponte.obterPilhaExecucao(1);
            expect(quadros.length).toBeGreaterThan(0);
            expect(quadros[0].linha).toBe(3);
            expect(quadros[0].coluna).toBe(1);

            expect(await ponte.obterEscopos(9999)).toEqual([]);

            const escopos = await ponte.obterEscopos(quadros[0].id);
            expect(escopos).toHaveLength(1);
            expect(escopos[0].nome).toBe('Locais');
            expect(escopos[0].expensive).toBe(false);

            expect(await ponte.obterVariaveis(9999)).toEqual([]);

            const variaveis = await ponte.obterVariaveis(escopos[0].variablesReference);
            const nomes = variaveis.map((v) => v.nome);
            expect(nomes).toEqual(expect.arrayContaining(['a', 'b']));
            const variavelA = variaveis.find((v) => v.nome === 'a');
            expect(variavelA.valor).toBe('1');
            expect(variavelA.variablesReference).toBe(0);
        });

        it('deve continuar até o próximo ponto de parada e depois até o fim', async () => {
            await ponte.executarAtePrimeiroPontoParada();

            expect(await ponte.continuar(99)).toBeNull();

            const segundaParada = await ponte.continuar(1);
            expect(segundaParada).not.toBeNull();
            expect(segundaParada.linha).toBe(7);
            expect(segundaParada.motivo).toBe('breakpoint');

            const fim = await ponte.continuar(1);
            expect(fim).toBeNull();
        });

        it('deve avançar com proximo, adentrarEscopo e sairEscopo', async () => {
            await ponte.executarAtePrimeiroPontoParada();

            expect(await ponte.proximo(99)).toBeNull();
            expect(await ponte.adentrarEscopo(99)).toBeNull();
            expect(await ponte.sairEscopo(99)).toBeNull();

            const passo = await ponte.proximo(1);
            if (passo) {
                expect(passo.motivo).toBe('step');
            }

            const adentrar = await ponte.adentrarEscopo(1);
            if (adentrar) {
                expect(adentrar.motivo).toBe('step');
            }

            const sair = await ponte.sairEscopo(1);
            if (sair) {
                expect(sair.motivo).toBe('step');
            }
        });

        it('deve limpar a sessão ao encerrar', async () => {
            await ponte.executarAtePrimeiroPontoParada();
            await ponte.encerrarSessao();

            await expect(ponte.obterThreads()).rejects.toThrow('Sessao de depuracao ainda nao foi iniciada');
        });
    });
});
