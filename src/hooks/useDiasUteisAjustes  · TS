// src/hooks/useDiasUteisAjustes.ts
// Carrega os ajustes manuais de dias úteis (tabela dias_uteis_ajuste) e aplica em lib/diasUteis.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { setAjustesDiasUteis, type AjusteDias } from "@/lib/diasUteis";

export interface AjusteRow { ano: number; mes: number; total: number; passados: number | null }

export async function fetchAjustes(ano: number): Promise<AjusteRow[]> {
  const { data, error } = await supabase.from("dias_uteis_ajuste").select("ano, mes, total, passados").eq("ano", ano);
  if (error) throw error;
  return (data ?? []) as AjusteRow[];
}

/** Retorna um número de versão que muda quando os ajustes mudam (use em deps de useMemo). */
export function useDiasUteisAjustes(ano: number): number {
  const q = useQuery({
    queryKey: ["dias-uteis-ajuste", ano],
    queryFn: async () => {
      const rows = await fetchAjustes(ano).catch(() => [] as AjusteRow[]); // tabela ausente = sem ajustes
      const map: Record<string, AjusteDias> = {};
      for (const r of rows) map[`${r.ano}-${r.mes}`] = { total: Number(r.total), passados: r.passados == null ? null : Number(r.passados) };
      setAjustesDiasUteis(map);
      return map;
    },
    staleTime: 60_000, refetchOnWindowFocus: false,
  });
  return q.dataUpdatedAt;
}
