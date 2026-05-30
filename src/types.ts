export interface Settings {
  consumo_watts: string;
  custo_kwh: string;
  valor_impressora: string;
  vida_util_horas: string;
  custo_filamento_padrao: string;
  lucro_minimo_projeto: string;
  valor_mao_obra: string;
}

export interface Project {
  id: number | null;
  nome: string;
  nome_cliente: string;
  quantidade_pecas: string;
  gramas_filamento: string;
  horas_impressao: string;
  tempo_acabamento: string;
  custo_filamento_kg: string;
  custo_outros: string;
  custo_embalagem: string;
  margem_lucro_percentual: string;
  falha_risco_percentual: string;
  venda_realizada: boolean;
}

export interface Filament {
  id: number;
  type: string;
  colorName: string;
  colorHex: string;
  initialWeight: string;
  currentWeight: string;
  cost: string;
  supplier?: string;
  purchaseDate?: string;
}

export interface HistoryItem extends Project {
  id: number;
  date: string;
  finalPrice: number;
  totalCost: number;
}
