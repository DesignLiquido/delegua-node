import { ConstrutoInterface, Declaracao } from "@designliquido/delegua";

import { InterpretadorComImportacaoInterface } from "../interfaces/interpretador-com-importacao-interface";

/**
 * Declaração devolvida ao importar um módulo.
 */
export class ModuloDeclaracoes implements ConstrutoInterface {
    linha: number;
    hashArquivo: number;
    nomeModulo?: string;
    declaracoes: Declaracao[];
    /**
     * Tipo informado ao avaliador sintático do núcleo, que não identifica
     * construtos pelo nome da classe (nomes mudam ao empacotar o código).
     */
    tipo = 'módulo';

    constructor(linha: number, hashArquivo: number, declaracoes: Declaracao[]) {
        this.linha = linha;
        this.hashArquivo = hashArquivo;
        this.declaracoes = declaracoes;
    }

    async aceitar(visitante: InterpretadorComImportacaoInterface): Promise<any> {
        return visitante.visitarDeclaracaoModuloDeclaracoes(this);
    }

    paraTexto(): string {
        return `<módulo-declarações />`;
    }

    paraTextoSaida(): string {
        throw new Error("Método não implementado.");
    }
}