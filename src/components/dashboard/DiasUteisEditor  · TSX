// src/components/dashboard/DiasUteisEditor.tsx
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { MESES_LONGO } from "@/lib/formato";
import { diasUteisMesAuto, diasUteisPassadosMesAuto } from "@/lib/diasUteis";
import { fetchAjustes } from "@/hooks/useDiasUteisAjustes";

type Campo = { total: string; passados: string };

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
      v[m] = { total: a ? String(a.total) : "", passados: a && a.passados != null ? String(a.passados) : "" };
    }
    setVals(v);
  }, [aberto, q.data]);

  const set = (m: number, k: keyof Campo, x: string) => setVals((p) => ({ ...p, [m]: { ...p[m], [k]: x.replace(/\D/g, "").slice(0, 2) } }));

  const salvar = async () => {
    setSalvando(true);
    try {
      const up: { ano: number; mes: number; total: number; passados: number | null }[] = [];
      const del: number[] = [];
      for (let m = 1; m <= 12; m++) {
        const c = vals[m]; if (!c) continue;
        if (c.total === "" && c.passados === "") { del.push(m); continue; }
        const total = c.total === "" ? diasUteisMesAuto(ano, m) : Number(c.total);
        const passados = c.passados === "" ? null : Math.min(Number(c.passados), total);
        up.push({ ano, mes: m, total, passados });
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
            <DialogDescription>Deixe em branco para usar o cálculo automático (sábado Jan–Abr, sem domingos e feriados). "Passados" em branco = automático pela data de hoje.</DialogDescription>
          </DialogHeader>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-[#5c6a50]"><th className="py-1">Mês</th><th className="text-center">Auto</th><th className="text-center">Total</th><th className="text-center">Passados</th></tr></thead>
            <tbody>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <tr key={m} className="border-t border-[#eef1eb]">
                  <td className="py-1.5 font-medium">{MESES_LONGO[m - 1]}</td>
                  <td className="text-center text-[#5c6a50]">{diasUteisMesAuto(ano, m)} / {diasUteisPassadosMesAuto(ano, m)}</td>
                  <td className="text-center"><input inputMode="numeric" value={vals[m]?.total ?? ""} onChange={(e) => set(m, "total", e.target.value)} className="w-14 rounded-md border border-border px-2 py-1 text-center" placeholder="auto" /></td>
                  <td className="text-center"><input inputMode="numeric" value={vals[m]?.passados ?? ""} onChange={(e) => set(m, "passados", e.target.value)} className="w-14 rounded-md border border-border px-2 py-1 text-center" placeholder="auto" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-[#5c6a50] mt-2">Auto = total / passados até hoje.</p>
          <DialogFooter className="mt-4 flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
