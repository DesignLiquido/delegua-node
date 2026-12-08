import { BIBLIOTECAS_DELEGUA } from '../mecanismo-importacao-bibliotecas';
import {
    DefinicaoArgumentoModuloEmbutido,
    DefinicaoMembroModuloEmbutido,
    definicoesModulosEmbutidos,
} from './definicoes-embutidas';

/** Versão do formato de `definicoes-modulos.json`, lido por editores (`delegua-lsp`). */
export const VERSAO_FORMATO_DEFINICOES_MODULOS = 1;

/** Nome do arquivo publicado na raiz do pacote, referenciado em `package.json` (`delegua.definicoesModulos`). */
export const ARQUIVO_DEFINICOES_MODULOS = 'definicoes-modulos.json';

/** Grafias sem acento usadas por algumas bibliotecas → nomes de tipos de Delégua. */
const tiposNormalizados: { [tipo: string]: string } = {
    numero: 'número',
    logico: 'lógico',
    dicionario: 'dicionário',
};

function normalizarTipo(tipo: unknown): string {
    if (typeof tipo !== 'string' || tipo.trim() === '') {
        return 'qualquer';
    }
    if (tipo.endsWith('[]')) {
        return `${normalizarTipo(tipo.slice(0, -2))}[]`;
    }
    return tiposNormalizados[tipo] ?? tipo;
}

/**
 * Campos de um membro de `delegua-modulo` que mudam só o que é publicado, mantendo os tipos
 * usados pelo avaliador sintático do delegua-node. Servem para publicar a interface da realização
 * llvm quando o node a realiza com outros tipos: por exemplo, `opaco:json` para valores JSON, que
 * no node são dicionários (e continuam aceitando acesso por índice).
 */
export interface PublicacaoMembroInterface {
    /** Tipo de retorno publicado, no lugar de `tipoRetorno`. */
    tipoRetornoPublicado?: string;
    /** Argumentos publicados, no lugar de `argumentos` (ex.: quando a aridade do node é outra). */
    argumentosPublicados?: (DefinicaoArgumentoModuloEmbutido & { tipoPublicado?: string })[];
}

/** Membro no formato publicado, a partir de uma definição embutida ou de um `delegua-modulo`. */
function publicarMembro(membro: Partial<DefinicaoMembroModuloEmbutido> & PublicacaoMembroInterface) {
    const argumentos: (DefinicaoArgumentoModuloEmbutido & { tipoPublicado?: string })[] = Array.isArray(
        membro.argumentosPublicados
    )
        ? membro.argumentosPublicados
        : Array.isArray(membro.argumentos)
          ? membro.argumentos
          : [];
    return {
        argumentos: argumentos.map((argumento) => ({
            nome: argumento.nome,
            // `tipoPublicado`: tipo publicado do argumento, no lugar de `tipo`.
            tipo: normalizarTipo(argumento.tipoPublicado ?? argumento.tipo),
            ...(argumento.documentacao ? { documentacao: argumento.documentacao } : {}),
            ...(argumento.obrigatorio === false ? { obrigatorio: false } : {}),
        })),
        tipoRetorno: normalizarTipo(membro.tipoRetornoPublicado ?? membro.tipoRetorno),
        ...(membro.ehValor ? { ehValor: true } : {}),
        ...(typeof membro.documentacao === 'string' && membro.documentacao.trim()
            ? { documentacao: membro.documentacao }
            : {}),
    };
}

function publicarMembros(membros: { [nome: string]: any } | undefined) {
    const resultado: { [nome: string]: unknown } = {};
    for (const [nome, membro] of Object.entries(membros ?? {})) {
        resultado[nome] = publicarMembro(membro);
    }
    return resultado;
}

function publicarPropriedades(propriedades: { [nome: string]: any } | undefined) {
    const resultado: { [nome: string]: unknown } = {};
    for (const [nome, propriedade] of Object.entries(propriedades ?? {})) {
        if (nome === 'metodos') {
            continue;
        }
        const tipo = typeof propriedade === 'string' ? propriedade : propriedade?.tipo;
        resultado[nome] = {
            tipo: normalizarTipo(tipo),
            ...(typeof propriedade?.documentacao === 'string' ? { documentacao: propriedade.documentacao } : {}),
        };
    }
    return resultado;
}

/**
 * Módulo publicado a partir do manifesto `delegua-modulo` de uma biblioteca npm: funções
 * (entradas com `funcao`) viram membros; classes (entradas com `implementacao`), `classes`.
 * Objetos expostos diretamente (`objeto`) não têm assinatura declarada e ficam de fora.
 */
export function publicarManifesto(manifesto: { [nome: string]: any }) {
    const membros: { [nome: string]: unknown } = {};
    const classes: { [nome: string]: unknown } = {};
    for (const [nome, entrada] of Object.entries(manifesto)) {
        if (entrada && typeof entrada.funcao === 'function') {
            membros[nome] = publicarMembro(entrada);
        } else if (entrada && typeof entrada.implementacao === 'function') {
            const propriedades = publicarPropriedades(entrada.propriedades);
            classes[nome] = {
                ...(typeof entrada.documentacao === 'string' ? { documentacao: entrada.documentacao } : {}),
                ...(Object.keys(propriedades).length ? { propriedades } : {}),
                metodos: publicarMembros(entrada.metodos ?? entrada.propriedades?.metodos),
            };
        }
    }
    return {
        membros,
        ...(Object.keys(classes).length ? { classes } : {}),
    };
}

/** Manifesto `delegua-modulo` de uma biblioteca npm instalada, se ela tiver um. */
function lerManifesto(pacote: string): { [nome: string]: any } | undefined {
    try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const exportado = require(`${pacote}/delegua-modulo`);
        const primeiro = Object.values(exportado)[0];
        return primeiro && typeof primeiro === 'object' ? (primeiro as { [nome: string]: any }) : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Conteúdo de `definicoes-modulos.json` da realização `node`: módulos embutidos e bibliotecas
 * npm de Delégua que declaram suas assinaturas em `delegua-modulo`, em ordem alfabética.
 * Módulos embutidos prevalecem sobre bibliotecas de mesmo nome, como na importação.
 * @returns O conteúdo do arquivo e as bibliotecas sem `delegua-modulo` (não publicadas).
 */
export function gerarDefinicoesModulos(): { json: string; bibliotecasSemDefinicoes: string[] } {
    const modulos: { [nome: string]: unknown } = {};
    const bibliotecasSemDefinicoes: string[] = [];

    // Um nome por pacote: o primeiro, sem acentos.
    const pacotes = new Map<string, string>();
    for (const [nome, pacote] of Object.entries(BIBLIOTECAS_DELEGUA)) {
        if (!pacotes.has(pacote)) {
            pacotes.set(pacote, nome);
        }
    }
    for (const [pacote, nome] of pacotes) {
        if (nome in definicoesModulosEmbutidos) {
            continue;
        }
        const manifesto = lerManifesto(pacote);
        if (manifesto) {
            modulos[nome] = publicarManifesto(manifesto);
        } else {
            bibliotecasSemDefinicoes.push(nome);
        }
    }

    for (const [nome, definicao] of Object.entries(definicoesModulosEmbutidos)) {
        modulos[nome] = {
            ...(definicao.documentacao ? { documentacao: definicao.documentacao } : {}),
            membros: publicarMembros(definicao.membros),
        };
    }

    const ordenados: { [nome: string]: unknown } = {};
    for (const nome of Object.keys(modulos).sort()) {
        ordenados[nome] = modulos[nome];
    }
    const conteudo = {
        versaoFormato: VERSAO_FORMATO_DEFINICOES_MODULOS,
        realizacao: 'node',
        modulos: ordenados,
    };
    return { json: JSON.stringify(conteudo, null, 4) + '\n', bibliotecasSemDefinicoes };
}
