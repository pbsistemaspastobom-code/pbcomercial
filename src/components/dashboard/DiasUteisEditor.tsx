// src/components/dashboard/DiasUteisEditor.tsx
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { MESES_LONGO } from "@/lib/formato";
import { diasUteisMesAuto } from "@/lib/diasUteis";
import { fetchAjustes } from "@/hooks/useDiasUteisAjustes";

type Campo = { total: string };

export function DiasUteisEditor({ ano }: { ano: number }) {
  const [aberto, setAberto] = useState(false);
  const [vals, setVals] = useState<Record<number, Campo>>({});
  const [salvando, setSalvando] = useState(false);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["dias-uteis-ajuste-form", ano], queryFn: () => fetchAjustes(ano), enabled: aberto, staleTime: 0 });

  useEffect(() => {
    if (!aberto) return;
    const v: Record<number, Campo> = {};
    for (let m = 1; m <= 12; m++) {
      const a = (q.data ?? []).find((r) => r.mes === m);
      v[m] = { total: a ? String(a.total) : "" };
    }
    setVals(v);
  }, [aberto, q.data]);

  const set = (m: number, x: string) => setVals((p) => ({ ...p, [m]: { total: x.replace(/\D/g, "").slice(0, 2) } }));

  const salvar = async () => {
    setSalvando(true);
    try {
      const up: { ano: number; mes: number; total: number; passados: number | null }[] = [];
      const del: number[] = [];
      for (let m = 1; m <= 12; m++) {
        const c = vals[m]; if (!c) continue;
        if (c.total === "") { del.push(m); continue; }
        up.push({ ano, mes: m, total: Math.min(Number(c.total), 31), passados: null });
      }
      if (up.length) { const { error } = await supabase.from("dias_uteis_ajuste").upsert(up, { onConflict: "ano,mes" }); if (error) throw error; }
      if (del.length) { const { error } = await supabase.from("dias_uteis_ajuste").delete().eq("ano", ano).in("mes", del); if (error) throw error; }
      await qc.invalidateQueries({ queryKey: ["dias-uteis-ajuste"] });
      window.dispatchEvent(new CustomEvent("metas-data-changed"));
      toast.success("Dias úteis atualizados");
      setAberto(false);
    } catch (e) {
      toast.error("Não foi possível salvar. Rode o SQL criar_dias_uteis_ajuste.sql no Supabase. " + ((e as Error)?.message ?? ""));
    } finally { setSalvando(false); }
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setAberto(true)} className="gap-1.5"><Pencil className="w-3.5 h-3.5" /> Editar dias úteis</Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar dias úteis {ano}</DialogTitle>
            <DialogDescription>Altere só o total de dias úteis do mês. Em branco = cálculo automático (sábado Jan–Abr, sem domingos e feriados). Os dias passados são sempre contados automaticamente pela data de hoje.</DialogDescription>
          </DialogHeader>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-[#5c6a50]"><th className="py-1">Mês</th><th className="text-center">Automático</th><th className="text-center">Total (manual)</th></tr></thead>
            <tbody>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <tr key={m} className="border-t border-[#eef1eb]">
                  <td className="py-1.5 font-medium">{MESES_LONGO[m - 1]}</td>
                  <td className="text-center text-[#5c6a50]">{diasUteisMesAuto(ano, m)}</td>
                  <td className="text-center"><input inputMode="numeric" value={vals[m]?.total ?? ""} onChange={(e) => set(m, e.target.value)} className="w-14 rounded-md border border-border px-2 py-1 text-center" placeholder="auto" /></td>
                </tr>
              ))}
            </tbody>
          </table>
                    <DialogFooter className="mt-4 flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
