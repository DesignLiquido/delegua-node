/**
 * Definições dos módulos embutidos no delegua-node (`argumentos`, `processo`, `rede`, `memoria`):
 * argumentos nomeados, tipos e documentação de cada membro.
 *
 * Esses módulos têm a mesma interface dos módulos homônimos do delegua-llvm; os textos vêm de lá.
 * As realizações (`criarModuloXxx`) ficam nos arquivos de cada módulo, e um teste unitário confere
 * que membros e aridades correspondem a estas definições.
 *
 * `ferramentas/gerar-definicoes-modulos.ts` publica estas definições, junto com as das bibliotecas
 * npm (`@designliquido/delegua-*`), em `definicoes-modulos.json`, lido por editores.
 */

export interface DefinicaoArgumentoModuloEmbutido {
    nome: string;
    tipo: string;
    documentacao?: string;
    /** Falso para argumentos opcionais. Padrão: verdadeiro. */
    obrigatorio?: boolean;
}

export interface DefinicaoMembroModuloEmbutido {
    argumentos: DefinicaoArgumentoModuloEmbutido[];
    tipoRetorno: string;
    documentacao?: string;
    /** Membro que é um valor (`argumentos.quantidade`), e não uma função: lido sem chamada. */
    ehValor?: boolean;
}

export interface DefinicaoModuloEmbutido {
    nome: string;
    documentacao?: string;
    membros: { [nomeMembro: string]: DefinicaoMembroModuloEmbutido };
}

export const definicaoModuloArgumentos: DefinicaoModuloEmbutido = {
    nome: 'argumentos',
    documentacao: `Argumentos da linha de comando do programa, sem o caminho do próprio executável. Opções podem ser escritas como \`--nome valor\`, \`--nome=valor\` ou \`-n valor\`.

\`\`\`delegua
var argumentos = importar("argumentos")
escreva(argumentos.quantidade)
escreva(argumentos.obterArgumento("saida", "padrao.txt"))
\`\`\``,
    membros: {
        argumentos: {
            argumentos: [],
            tipoRetorno: 'texto[]',
            ehValor: true,
            documentacao: 'Todos os argumentos, como vetor de textos.',
        },
        argumentosNomeados: {
            argumentos: [],
            tipoRetorno: 'dicionário',
            ehValor: true,
            documentacao: 'Opções da linha de comando, por nome: `--nome=valor`, `--nome valor`, `-n valor`, ou `verdadeiro` para uma opção sem valor. O valor seguinte só é da opção se não começar com `-`.',
        },
        quantidade: {
            argumentos: [],
            tipoRetorno: 'inteiro',
            ehValor: true,
            documentacao: 'Quantidade de argumentos informados ao programa.',
        },
        quantidadeArgumentos: {
            argumentos: [],
            tipoRetorno: 'inteiro',
            documentacao: 'Quantidade de argumentos informados ao programa.',
        },
        argumento: {
            argumentos: [{ nome: 'indice', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Argumento de índice `indice` (a partir de 0), ou texto vazio fora do intervalo.',
        },
        temArgumento: {
            argumentos: [{ nome: 'nome', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Se a opção `nome` foi informada.',
        },
        obterArgumento: {
            argumentos: [{ nome: 'nome', tipo: 'texto' }, { nome: 'padrao', tipo: 'qualquer' }],
            tipoRetorno: 'qualquer',
            documentacao: 'Valor da opção `nome`, ou `padrao` se ela não foi informada.',
        },
    },
};

export const definicaoModuloProcesso: DefinicaoModuloEmbutido = {
    nome: 'processo',
    documentacao: `Informações e controle do processo atual e execução de programas.

\`\`\`delegua
var processo = importar("processo")
escreva(processo.sistemaOperacional())
var saida = processo.executarCapturando("git", ["rev-parse", "HEAD"], "")
se processo.ultimoCodigoSaida() != 0 {
    processo.escreverErro("falhou")
    processo.sair(1)
}
\`\`\``,
    membros: {
        sair: {
            argumentos: [{ nome: 'codigo', tipo: 'inteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Encerra o programa com o código de saída informado (descarrega a saída padrão e a de erro antes).',
        },
        escreverErro: {
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'vazio',
            documentacao: 'Escreve o texto na saída de erro, seguido de quebra de linha.',
        },
        escreverSemQuebra: {
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'vazio',
            documentacao: 'Escreve o texto na saída padrão, sem quebra de linha, e a descarrega.',
        },
        ehTerminal: {
            argumentos: [{ nome: 'descritor', tipo: 'inteiro' }],
            tipoRetorno: 'lógico',
            documentacao: 'Se o descritor (0: entrada, 1: saída, 2: erro) é um terminal que interpreta sequências ANSI (cores, retorno de carro, apagar linha). No Windows, ativa o processamento dessas sequências no console.',
        },
        lerTecla: {
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Lê uma única tecla da entrada padrão em modo bruto (sem eco e sem aguardar Enter). Retorna "cima", "baixo", "esquerda", "direita", "enter", "esc", "ctrl+c", "backspace", "tab", "espaco", o caractere digitado, ou "" em fim de entrada.',
        },
        sistemaOperacional: {
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Sistema operacional para o qual o programa foi compilado: "windows", "darwin", "linux", "freebsd", "wasm" ou "desconhecido".',
        },
        arquitetura: {
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Arquitetura para a qual o programa foi compilado: "amd64", "arm64", "386", "arm", "riscv64", "wasm32" ou "desconhecida".',
        },
        variavelAmbiente: {
            argumentos: [{ nome: 'nome', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Valor da variável de ambiente, ou `nulo` se não estiver definida.',
        },
        definirVariavelAmbiente: {
            argumentos: [{ nome: 'nome', tipo: 'texto' }, { nome: 'valor', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Define a variável de ambiente para este processo e seus filhos.',
        },
        executar: {
            argumentos: [{ nome: 'programa', tipo: 'texto' }, { nome: 'argumentos', tipo: 'texto[]' }, { nome: 'diretorio', tipo: 'texto' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Executa `programa` com `argumentos` (pode ser `nulo`) no `diretorio` (`nulo` ou "": diretório atual), herdando entrada, saída e erro. Não passa por um interpretador de comandos: os argumentos chegam ao programa exatamente como informados. Retorna o código de saída, ou -1 se o programa não pôde ser iniciado.',
        },
        executarCapturando: {
            argumentos: [{ nome: 'programa', tipo: 'texto' }, { nome: 'argumentos', tipo: 'texto[]' }, { nome: 'diretorio', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Como `executar`, mas captura e retorna a saída padrão do programa. O código de saída fica disponível em `ultimoCodigoSaida()`.',
        },
        ultimoCodigoSaida: {
            argumentos: [],
            tipoRetorno: 'inteiro',
            documentacao: 'Código de saída da última chamada a `executarCapturando`.',
        },
    },
};

export const definicaoModuloRede: DefinicaoModuloEmbutido = {
    nome: 'rede',
    documentacao: `Soquetes TCP (IPv4 e IPv6) com tempo limite, em milissegundos (negativo: sem limite). Soquetes são fechados automaticamente ao fim do seu ciclo de vida, ou antes, com \`fechar\`. \`nulo\` indica falha; o motivo fica em \`ultimoErro()\`.

\`\`\`delegua
var rede = importar("rede")
var servidor = rede.escutar("127.0.0.1", 0)
var conexao = rede.aceitar(servidor, 120000)
var requisicao = rede.lerAte(conexao, "\\r\\n\\r\\n", 65536, 5000)
rede.escrever(conexao, "HTTP/1.1 200 OK\\r\\nContent-Length: 2\\r\\nConnection: close\\r\\n\\r\\nok")
rede.fechar(conexao)
\`\`\``,
    membros: {
        escutar: {
            argumentos: [{ nome: 'endereco', tipo: 'texto' }, { nome: 'porta', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:soquete',
            documentacao: 'Escuta conexões em `endereco`:`porta` ("127.0.0.1", "::1", "0.0.0.0", ...). Porta 0: o sistema escolhe.',
        },
        portaLocal: {
            argumentos: [{ nome: 'soquete', tipo: 'opaco:soquete' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Porta local do soquete (útil após escutar na porta 0), ou -1 em caso de erro.',
        },
        aceitar: {
            argumentos: [{ nome: 'servidor', tipo: 'opaco:soquete' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:soquete',
            documentacao: 'Espera uma conexão no servidor. `nulo` se o tempo esgotar ou houver erro.',
        },
        conectar: {
            argumentos: [{ nome: 'host', tipo: 'texto' }, { nome: 'porta', tipo: 'inteiro' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'opaco:soquete',
            documentacao: 'Conecta a `host`:`porta`. `nulo` se o tempo esgotar ou houver erro.',
        },
        ler: {
            argumentos: [{ nome: 'conexao', tipo: 'opaco:soquete' }, { nome: 'maxBytes', tipo: 'inteiro' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Lê até `maxBytes` bytes já disponíveis (espera por pelo menos um). Texto vazio quando a conexão foi fechada pelo outro lado; `nulo` se o tempo esgotar ou houver erro.',
        },
        lerAte: {
            argumentos: [{ nome: 'conexao', tipo: 'opaco:soquete' }, { nome: 'delimitador', tipo: 'texto' }, { nome: 'maxBytes', tipo: 'inteiro' }, { nome: 'tempoLimiteMs', tipo: 'inteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Lê até encontrar `delimitador` (incluído no resultado), a conexão fechar ou `maxBytes`. Bytes recebidos depois do delimitador ficam guardados para a próxima leitura. O tempo limite vale para a leitura inteira. `nulo` se o tempo esgotar ou houver erro.',
        },
        escrever: {
            argumentos: [{ nome: 'conexao', tipo: 'opaco:soquete' }, { nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Envia todo o texto.',
        },
        escreverArquivo: {
            argumentos: [{ nome: 'conexao', tipo: 'opaco:soquete' }, { nome: 'caminho', tipo: 'texto' }],
            tipoRetorno: 'lógico',
            documentacao: 'Envia o conteúdo bruto (bytes) de um arquivo, sem conversão de texto.',
        },
        fechar: {
            argumentos: [{ nome: 'soquete', tipo: 'opaco:soquete' }],
            tipoRetorno: 'vazio',
            documentacao: 'Fecha o soquete.',
        },
        ultimoErro: {
            argumentos: [],
            tipoRetorno: 'texto',
            documentacao: 'Descrição do último erro de rede (ex.: "tempo esgotado").',
        },
        codificarComponenteUrl: {
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Codificação percentual de um componente de URL (RFC 3986: mantém A-Z, a-z, 0-9, `-`, `_`, `.` e `~`).',
        },
        decodificarComponenteUrl: {
            argumentos: [{ nome: 'texto', tipo: 'texto' }],
            tipoRetorno: 'texto',
            documentacao: 'Decodifica `%XX` e `+` (como espaço, ao estilo de formulários e consultas).',
        },
    },
};

export const definicaoModuloMemoria: DefinicaoModuloEmbutido = {
    nome: 'memoria',
    documentacao: `Memória bruta para chamadas a bibliotecas nativas (parâmetros de saída, áreas de memória, campos de estruturas C). Deslocamentos em bytes.

\`\`\`delegua
var memoria = importar("memoria")
var saida = memoria.alocar(memoria.tamanhoPonteiro())
Git.abrirRepositorio(saida, ".")
var repositorio = memoria.lerPonteiro(saida, 0)
memoria.liberar(saida)
\`\`\``,
    membros: {
        alocar: {
            argumentos: [{ nome: 'bytes', tipo: 'inteiro' }],
            tipoRetorno: 'ponteiro',
            documentacao: 'Bloco de `bytes` bytes zerados, ou `nulo` se `bytes` ≤ 0 ou faltar memória.',
        },
        liberar: {
            argumentos: [{ nome: 'ponteiro', tipo: 'ponteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Libera um bloco obtido com `alocar`.',
        },
        tamanhoPonteiro: {
            argumentos: [],
            tipoRetorno: 'inteiro',
            documentacao: 'Tamanho de um ponteiro, em bytes.',
        },
        deslocar: {
            argumentos: [{ nome: 'ponteiro', tipo: 'ponteiro' }, { nome: 'bytes', tipo: 'longo' }],
            tipoRetorno: 'ponteiro',
            documentacao: 'Ponteiro avançado em `bytes` bytes.',
        },
        copiar: {
            argumentos: [{ nome: 'destino', tipo: 'ponteiro' }, { nome: 'origem', tipo: 'ponteiro' }, { nome: 'bytes', tipo: 'longo' }],
            tipoRetorno: 'vazio',
            documentacao: 'Copia `bytes` bytes de `origem` para `destino` (as áreas podem se sobrepor).',
        },
        lerPonteiro: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'ponteiro',
            documentacao: 'Ponteiro guardado em `base` + `deslocamento`.',
        },
        lerInteiro: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Inteiro de 32 bits guardado em `base` + `deslocamento`.',
        },
        lerLongo: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'longo',
            documentacao: 'Inteiro de 64 bits guardado em `base` + `deslocamento`.',
        },
        lerNumero: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'número',
            documentacao: 'Número de ponto flutuante (64 bits) guardado em `base` + `deslocamento`.',
        },
        lerByte: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'inteiro',
            documentacao: 'Byte (0 a 255) guardado em `base` + `deslocamento`.',
        },
        lerTexto: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }],
            tipoRetorno: 'texto',
            documentacao: 'Cópia do texto apontado pelo ponteiro guardado em `base` + `deslocamento` (`nulo` se o ponteiro for nulo).',
        },
        escreverPonteiro: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'ponteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o ponteiro `valor` em `base` + `deslocamento`.',
        },
        escreverInteiro: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'inteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o inteiro de 32 bits `valor` em `base` + `deslocamento`.',
        },
        escreverLongo: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'longo' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o inteiro de 64 bits `valor` em `base` + `deslocamento`.',
        },
        escreverNumero: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'número' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o número de ponto flutuante (64 bits) `valor` em `base` + `deslocamento`.',
        },
        escreverByte: {
            argumentos: [{ nome: 'base', tipo: 'ponteiro' }, { nome: 'deslocamento', tipo: 'longo' }, { nome: 'valor', tipo: 'inteiro' }],
            tipoRetorno: 'vazio',
            documentacao: 'Guarda o byte `valor` em `base` + `deslocamento`.',
        },
        textoDe: {
            argumentos: [{ nome: 'ponteiro', tipo: 'ponteiro' }],
            tipoRetorno: 'texto',
            documentacao: 'Cópia dos caracteres em `ponteiro` até o caractere nulo (`nulo` se o ponteiro for nulo).',
        },
        textoDeTamanho: {
            argumentos: [{ nome: 'ponteiro', tipo: 'ponteiro' }, { nome: 'bytes', tipo: 'longo' }],
            tipoRetorno: 'texto',
            documentacao: 'Cópia de exatamente `bytes` bytes em `ponteiro`, como texto.',
        },
    },
};
/** Módulos embutidos, pelo nome usado em `importar(...)`. */
export const definicoesModulosEmbutidos: { [nomeModulo: string]: DefinicaoModuloEmbutido } = {
    argumentos: definicaoModuloArgumentos,
    processo: definicaoModuloProcesso,
    rede: definicaoModuloRede,
    memoria: definicaoModuloMemoria,
};
