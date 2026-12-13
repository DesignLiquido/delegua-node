import * as caminho from 'path';
import * as os from 'os';
import * as sistemaArquivos from 'fs';



const execSyncFalso = jest.fn();
jest.mock('child_process', () => ({
    ...jest.requireActual('child_process'),
    execSync: (...argumentos: any[]) => execSyncFalso(...argumentos),
}));

const localizarElectronFalso = jest.fn();
jest.mock('../fontes/infraestruturas/invocacao-electron/infraestrutura-invocacao-electron', () => ({
    localizarElectron: () => localizarElectronFalso(),
    InfraestruturaInvocacaoElectron: jest.fn().mockImplementation((caminhoBinario: string) => ({
        tipo: 'invocacao-electron',
        caminhoBinario,
    })),
}));

const podeUsarHostWindowsFalso = jest.fn();
jest.mock('../fontes/infraestruturas/host-windows/infraestrutura-host-windows', () => ({
    podeUsarHostWindows: () => podeUsarHostWindowsFalso(),
    criarHostWindows: jest.fn(() => ({ tipo: 'host-windows' })),
}));

jest.mock('@designliquido/delegua-interface-grafica', () => {
    const metodosInterfaceGrafica = [
        'janela', 'botao', 'rotulo', 'caixaTexto', 'caixaVertical', 'caixaHorizontal', 'caixaLivre',
        'definirTexto', 'obterTexto', 'definirPosicao', 'definirTamanho', 'aoClicar', 'aoAlterar',
        'iniciar', 'encerrar',
    ];
    class InterfaceGrafica {
        infraestrutura: any;
        constructor(infraestrutura: any) {
            this.infraestrutura = infraestrutura;
            for (const metodo of metodosInterfaceGrafica) {
                (this as any)[metodo] = jest.fn();
            }
        }
    }
    return {
        InterfaceGrafica,
        InfraestruturaVazia: jest.fn().mockImplementation(() => ({ tipo: 'vazia' })),
        InfraestruturaWebView: jest.fn().mockImplementation((painel: any) => ({ tipo: 'webview', painel })),
        InfraestruturaElectron: jest.fn().mockImplementation(() => ({ tipo: 'electron' })),
        InfraestruturaWindows: jest.fn(),
    };
});

class ClasseDeManifesto {
    valor = 1;
}

jest.mock(
    'pacote-ficticio-manifesto/delegua-modulo',
    () => ({
        manifesto: {
            somar: {
                tipoRetorno: 'número',
                funcao: (a: number, b: number) => a + b,
                argumentos: [
                    { nome: 'a', tipo: 'número' },
                    { nome: 'b', tipo: 'número' },
                ],
            },
            Classe: {
                implementacao: ClasseDeManifesto,
                metodos: {},
                propriedades: {},
            },
            ImplementacaoNaoClasse: {
                implementacao: () => 1,
            },
            Singleton: {
                objeto: { versao: '1.0' },
            },
            Ignorado: {
                outraCoisa: true,
            },
        },
    }),
    { virtual: true }
);

jest.mock(
    'pacote-ficticio-npm',
    () => ({
        ClasseExportada: class ClasseExportada {},
        funcaoExportada: function funcaoExportada(x: number) {
            return x;
        },
        constanteExportada: 42,
    }),
    { virtual: true }
);

/**
 * Carrega o módulo sob teste isoladamente, já que ele guarda estado global
 * (fábrica de WebView e cache de pacotes).
 */
function carregarMecanismo(): typeof import('../fontes/mecanismo-importacao-bibliotecas') {
    let mecanismo: any;
    jest.isolateModules(() => {
        mecanismo = require('../fontes/mecanismo-importacao-bibliotecas');
    });
    return mecanismo;
}

describe('Mecanismo de importação de bibliotecas: cenários com dublês', () => {
    let infraestruturaForcadaOriginal: string | undefined;

    beforeEach(() => {
        infraestruturaForcadaOriginal = process.env.DELEGUA_GUI_INFRAESTRUTURA;
        delete process.env.DELEGUA_GUI_INFRAESTRUTURA;
        localizarElectronFalso.mockReset();
        podeUsarHostWindowsFalso.mockReset();
        execSyncFalso.mockReset();
    });

    afterEach(() => {
        if (infraestruturaForcadaOriginal === undefined) {
            delete process.env.DELEGUA_GUI_INFRAESTRUTURA;
        } else {
            process.env.DELEGUA_GUI_INFRAESTRUTURA = infraestruturaForcadaOriginal;
        }
    });

    describe('Interface gráfica', () => {
        const nomesMetodos = [
            'janela', 'botao', 'rotulo', 'caixaTexto', 'caixaVertical', 'caixaHorizontal', 'caixaLivre',
            'definirTexto', 'obterTexto', 'definirPosicao', 'definirTamanho', 'aoClicar', 'aoAlterar',
            'iniciar', 'encerrar',
        ];

        it('deve usar o host Windows quando forçado por variável de ambiente', async () => {
            process.env.DELEGUA_GUI_INFRAESTRUTURA = 'HOST-WINDOWS';
            const mecanismo = carregarMecanismo();

            const modulo = await mecanismo.default('InterfaceGrafica');

            expect(modulo.constructor.name).toBe('DeleguaModulo');
            expect(Object.keys(modulo.componentes)).toEqual(nomesMetodos);
            for (const nomeMetodo of nomesMetodos) {
                expect(modulo.componentes[nomeMetodo].constructor.name).toBe('FuncaoPadrao');
            }
            expect(localizarElectronFalso).not.toHaveBeenCalled();
        });

        it('deve usar a WebView quando há fábrica de painel registrada', async () => {
            const mecanismo = carregarMecanismo();
            const painel = { nome: 'painel' };
            const fabrica = jest.fn(() => painel);
            mecanismo.definirFabricaPainelWebView(fabrica);

            const modulo = await mecanismo.default('interface-grafica');

            expect(fabrica).toHaveBeenCalledTimes(1);
            expect(modulo.componentes).toHaveProperty('janela');
        });

        it('deve usar o Electron quando há `document` disponível', async () => {
            (global as any).document = {};
            try {
                const mecanismo = carregarMecanismo();
                const modulo = await mecanismo.default('interfacegrafica');
                expect(modulo.componentes).toHaveProperty('iniciar');
                expect(localizarElectronFalso).not.toHaveBeenCalled();
            } finally {
                delete (global as any).document;
            }
        });

        it('deve invocar o binário do Electron quando localizado', async () => {
            localizarElectronFalso.mockReturnValue('/caminho/electron');
            const mecanismo = carregarMecanismo();

            const modulo = await mecanismo.default('InterfaceGrafica');

            expect(modulo.componentes).toHaveProperty('encerrar');
            expect(podeUsarHostWindowsFalso).not.toHaveBeenCalled();
        });

        it('deve usar o host Windows quando não há Electron, mas o host está disponível', async () => {
            localizarElectronFalso.mockReturnValue(null);
            podeUsarHostWindowsFalso.mockReturnValue(true);
            const mecanismo = carregarMecanismo();

            const modulo = await mecanismo.default('InterfaceGrafica');

            expect(modulo.componentes).toHaveProperty('janela');
            expect(podeUsarHostWindowsFalso).toHaveBeenCalled();
        });

        it('deve avisar e usar infraestrutura vazia quando nada está disponível', async () => {
            localizarElectronFalso.mockReturnValue(null);
            podeUsarHostWindowsFalso.mockReturnValue(false);
            const aviso = jest.spyOn(console, 'warn').mockImplementation(() => {});
            try {
                const mecanismo = carregarMecanismo();
                const modulo = await mecanismo.default('InterfaceGrafica');

                expect(modulo.componentes).toHaveProperty('janela');
                expect(aviso).toHaveBeenCalledWith(expect.stringContaining('Nenhuma infraestrutura visual disponível'));
            } finally {
                aviso.mockRestore();
            }
        });
    });

    describe('Módulos embutidos', () => {
        it.each(['processo', 'rede', 'memoria', 'memória'])('deve carregar o módulo embutido "%s"', async (nome) => {
            const mecanismo = carregarMecanismo();
            const modulo = await mecanismo.default(nome);
            expect(modulo.constructor.name).toBe('DeleguaModulo');
            expect(Object.keys(modulo.componentes).length).toBeGreaterThan(0);
        });
    });

    describe('Manifesto `delegua-modulo`', () => {
        it('deve montar funções, classes e objetos a partir do manifesto', async () => {
            const mecanismo = carregarMecanismo();

            const modulo = await mecanismo.carregarBibliotecaDelegua('pacote-ficticio-manifesto');

            expect(modulo.nome).toBe('pacote-ficticio-manifesto');

            const somar = modulo.componentes['somar'] as any;
            expect(somar.constructor.name).toBe('FuncaoPadrao');
            expect(somar.descartarPrimeiroArgumento).toBe(false);
            expect(somar.tipoRetorno).toBe('número');
            expect(somar.argumentos).toHaveLength(2);

            expect(modulo.componentes['Classe'].constructor.name).toBe('ClasseDeModulo');
            expect(modulo.componentes['Singleton']).toEqual({ versao: '1.0' });

            // Implementação que não é classe e entradas desconhecidas são ignoradas.
            expect(modulo.componentes).not.toHaveProperty('ImplementacaoNaoClasse');
            expect(modulo.componentes).not.toHaveProperty('Ignorado');
        });
    });

    describe('Pacotes npm', () => {
        it('deve converter classes, funções e valores exportados', async () => {
            const mecanismo = carregarMecanismo();

            const modulo = await mecanismo.default('pacote-ficticio-npm');

            expect(modulo.componentes['ClasseExportada'].constructor.name).toBe('ClassePadrao');
            expect(modulo.componentes['funcaoExportada'].constructor.name).toBe('FuncaoPadrao');
            expect(modulo.componentes['constanteExportada']).toBe(42);
        });

        describe('instalação global', () => {
            let diretorioGlobal: string;

            beforeAll(() => {
                diretorioGlobal = sistemaArquivos.mkdtempSync(caminho.join(os.tmpdir(), 'npm-global-'));

                // Pacote com `main` explícito.
                const diretorioPacote = caminho.join(diretorioGlobal, 'pacote-global-ficticio');
                sistemaArquivos.mkdirSync(diretorioPacote);
                sistemaArquivos.writeFileSync(
                    caminho.join(diretorioPacote, 'package.json'),
                    JSON.stringify({ name: 'pacote-global-ficticio', main: './principal.js' })
                );
                sistemaArquivos.writeFileSync(
                    caminho.join(diretorioPacote, 'principal.js'),
                    'module.exports = { saudacao: function saudacao() { return "olá"; }, numero: 7 };'
                );

                // Pacote instalado dentro de `delegua/node_modules`, sem `main`.
                const diretorioPacoteAninhado = caminho.join(
                    diretorioGlobal,
                    'delegua',
                    'node_modules',
                    'pacote-aninhado-ficticio'
                );
                sistemaArquivos.mkdirSync(diretorioPacoteAninhado, { recursive: true });
                sistemaArquivos.writeFileSync(
                    caminho.join(diretorioPacoteAninhado, 'package.json'),
                    JSON.stringify({ name: 'pacote-aninhado-ficticio' })
                );
                sistemaArquivos.writeFileSync(
                    caminho.join(diretorioPacoteAninhado, 'index.js'),
                    'module.exports = { valor: 3 };'
                );
            });

            afterAll(() => {
                sistemaArquivos.rmSync(diretorioGlobal, { recursive: true, force: true });
            });

            it('deve carregar pacote do diretório global do npm e reutilizar o cache', async () => {
                execSyncFalso.mockReturnValue(`${diretorioGlobal}\n`);
                const mecanismo = carregarMecanismo();

                const modulo = await mecanismo.default('pacote-global-ficticio');
                expect(modulo.componentes['saudacao'].constructor.name).toBe('FuncaoPadrao');
                expect(modulo.componentes['numero']).toBe(7);

                const moduloEmCache = await mecanismo.default('pacote-global-ficticio');
                expect(moduloEmCache.componentes['numero']).toBe(7);

                // O diretório global é descoberto apenas uma vez.
                expect(execSyncFalso).toHaveBeenCalledTimes(1);
            });

            it('deve procurar dentro de `delegua/node_modules` e usar `index.js` por padrão', async () => {
                execSyncFalso.mockReturnValue(diretorioGlobal);
                const mecanismo = carregarMecanismo();

                const modulo = await mecanismo.default('pacote-aninhado-ficticio');
                expect(modulo.componentes['valor']).toBe(3);
            });

            it('deve lançar erro quando o pacote não existe em lugar nenhum', async () => {
                execSyncFalso.mockReturnValue(diretorioGlobal);
                const mecanismo = carregarMecanismo();

                await expect(mecanismo.default('pacote-que-nao-existe-em-lugar-nenhum')).rejects.toMatchObject({
                    mensagem: expect.stringContaining(
                        'Biblioteca pacote-que-nao-existe-em-lugar-nenhum não encontrada para importação'
                    ),
                });
            });

            it('carregarBibliotecaDelegua deve recorrer à instalação global quando não há manifesto local', async () => {
                execSyncFalso.mockReturnValue(diretorioGlobal);
                const mecanismo = carregarMecanismo();

                const modulo = await mecanismo.carregarBibliotecaDelegua('pacote-aninhado-ficticio');

                expect(modulo.constructor.name).toBe('DeleguaModulo');
                expect(modulo.nome).toBe('pacote-aninhado-ficticio');
                expect(modulo.componentes['valor']).toBe(3);
            });

            it('carregarBibliotecaDelegua deve lançar erro quando a biblioteca não existe localmente nem globalmente', async () => {
                execSyncFalso.mockReturnValue(diretorioGlobal);
                const mecanismo = carregarMecanismo();

                await expect(mecanismo.carregarBibliotecaDelegua('biblioteca-delegua-inexistente')).rejects.toMatchObject({
                    mensagem: expect.stringContaining(
                        'Biblioteca "biblioteca-delegua-inexistente" não encontrada para importação, nem por referência local, nem por instalação global.'
                    ),
                });
            });
        });
    });
});
