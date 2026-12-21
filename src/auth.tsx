// src/auth.tsx — controle de acesso (login, papéis e permissões)
import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { InstallPrompt } from "@/components/InstallPrompt";

export type Papel = "admin" | "gerencia" | "supervisao" | "vendedor";
export interface Usuario { usuario: string; papel: Papel; codigo_vendedor: string | null; }

interface AuthCtx {
  user: Usuario | null;
  login: (u: string, s: string) => Promise<boolean>;
  logout: () => void;
  carregando: boolean;
}
const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => { const c = useContext(Ctx); if (!c) throw new Error("useAuth fora do provider"); return c; };

const KEY = "pb_user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setUser(JSON.parse(raw)); } catch { /* ignore */ }
    setCarregando(false);
  }, []);

  const login = async (u: string, s: string) => {
    const { data, error } = await supabase.rpc("fazer_login", { p_usuario: u, p_senha: s });
    if (error || !data || !data.length) return false;
    const usr = data[0] as Usuario;
    setUser(usr);
    try { localStorage.setItem(KEY, JSON.stringify(usr)); } catch { /* ignore */ }
    return true;
  };
  const logout = () => { setUser(null); try { localStorage.removeItem(KEY); } catch { /* ignore */ } };

  return <Ctx.Provider value={{ user, login, logout, carregando }}>{children}</Ctx.Provider>;
}

export function usePermissoes() {
  const { user } = useAuth();
  const papel = user?.papel;
  return {
    papel,
    ehAdmin: papel === "admin",
    podeGerenciarUsuarios: papel === "admin",
    podeEditar: papel === "admin" || papel === "gerencia", // editar, importar, criar vendedores
    soLeitura: papel === "supervisao",
    ehVendedor: papel === "vendedor",
    codigoVendedor: user?.codigo_vendedor ?? null,
  };
}

// Troca de senha feita pelo próprio usuário: confere a senha atual e grava a nova
export function TrocarSenhaDialog({ open, onClose, usuarioFixo }: { open: boolean; onClose: () => void; usuarioFixo?: string }) {
  const [u, setU] = useState(usuarioFixo ?? "");
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [conf, setConf] = useState("");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (open) { setU(usuarioFixo ?? ""); setAtual(""); setNova(""); setConf(""); setErro(""); setOk(false); }
  }, [open, usuarioFixo]);
  if (!open) return null;

  const salvar = async () => {
    setErro("");
    if (!u.trim() || !atual || !nova) { setErro("Preencha todos os campos."); return; }
    if (nova.length < 6) { setErro("A nova senha precisa ter pelo menos 6 caracteres."); return; }
    if (nova !== conf) { setErro("A confirmação não confere com a nova senha."); return; }
    if (nova === atual) { setErro("A nova senha deve ser diferente da atual."); return; }
    setSalvando(true);
    try {
      const { data, error } = await supabase.rpc("fazer_login", { p_usuario: u.trim(), p_senha: atual });
      if (error || !data || !data.length) { setErro("Usuário ou senha atual incorretos."); return; }
      const { error: e2 } = await supabase.rpc("redefinir_senha", { p_usuario: u.trim(), p_senha: nova });
      if (e2) { setErro("Não foi possível trocar a senha. Fale com o administrador."); return; }
      setOk(true);
    } finally { setSalvando(false); }
  };

  const campo = "mt-1.5 w-full h-11 rounded-xl bg-[#EEF2FB] px-4 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-70";
  const rotulo = "text-[11px] font-bold text-ink-mute uppercase tracking-wide";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/45" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-white rounded-2xl shadow-xl p-6">
        <h2 className="font-headline text-lg font-extrabold text-ink">Trocar minha senha</h2>
        {ok ? (
          <>
            <p className="text-sm text-[#1C4416] bg-[#D6EDD3] rounded-xl px-4 py-3 mt-4">Senha alterada com sucesso. Use a nova senha no próximo acesso.</p>
            <button onClick={onClose} className="w-full h-11 mt-5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold">Fechar</button>
          </>
        ) : (
          <div className="space-y-4 mt-4">
            <div><label className={rotulo}>Usuário</label><input value={u} onChange={(e) => setU(e.target.value)} disabled={!!usuarioFixo} className={campo} autoFocus={!usuarioFixo} /></div>
            <div><label className={rotulo}>Senha atual</label><input type="password" value={atual} onChange={(e) => setAtual(e.target.value)} className={campo} autoFocus={!!usuarioFixo} /></div>
            <div><label className={rotulo}>Nova senha</label><input type="password" value={nova} onChange={(e) => setNova(e.target.value)} className={campo} /></div>
            <div><label className={rotulo}>Confirmar nova senha</label><input type="password" value={conf} onChange={(e) => setConf(e.target.value)} onKeyDown={(e) => e.key === "Enter" && salvar()} className={campo} /></div>
            {erro && <div className="text-sm text-[#9A3B32] bg-[#F7E3E1] rounded-xl px-4 py-2.5">{erro}</div>}
            <div className="flex gap-2 pt-1">
              <button onClick={onClose} disabled={salvando} className="flex-1 h-11 rounded-xl border border-border text-ink-soft font-semibold">Cancelar</button>
              <button onClick={salvar} disabled={salvando} className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold disabled:opacity-60">{salvando ? "Salvando..." : "Salvar"}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const PAPEL_LABEL: Record<Papel, string> = { admin: "Administrador", gerencia: "Gerência", supervisao: "Supervisão", vendedor: "Vendedor" };
export const rotuloPapel = (p?: string) => (p ? PAPEL_LABEL[p as Papel] ?? p : "");

export function Login() {
  const { login } = useAuth();
  const [u, setU] = useState("");
  const [s, setS] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [trocar, setTrocar] = useState(false);

  const entrar = async () => {
    if (!u.trim() || !s) { setErro("Preencha usuário e senha."); return; }
    setCarregando(true); setErro("");
    const ok = await login(u.trim(), s);
    if (!ok) { setErro("Usuário ou senha inválidos."); setCarregando(false); }
  };

  const inputCls =
    "w-full rounded-lg border border-[#CDD6C8] bg-[#F7F9F5] px-3.5 py-3 text-base text-[#191C1D] outline-none transition placeholder:text-[#6B7568] focus:border-[#3A7D2E] focus:bg-white focus:ring-2 focus:ring-[#3A7D2E]/25";

  return (
    // Mesmo padrão da tela de login do sistema de Logística (Tricampo): fonte Manrope e cores da marca
    <div className="relative flex min-h-screen items-center justify-center bg-[#EEF2EB] px-4 py-10 text-[#191C1D]" style={{ fontFamily: "'Manrope', system-ui, -apple-system, sans-serif" }}>
      <div className="w-full max-w-md">
        <div className="mb-7 flex flex-col items-center text-center">
          <img src="/logo.png" alt="Tricampo" className="h-auto w-[min(86vw,440px)] object-contain drop-shadow-sm" />
          <p className="mt-4 text-base text-[#4A554A]">Portal Comercial</p>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); entrar(); }}
          className="rounded-2xl border border-[#CDD6C8] bg-white/90 p-6 shadow-[0_18px_50px_-16px_rgba(28,68,22,0.32)] backdrop-blur sm:p-8">
          <label className="mb-4 block">
            <span className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-[#4A554A]">Usuário</span>
            <input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" placeholder="seu usuário" autoFocus className={inputCls} />
          </label>

          <label className="mb-5 block">
            <span className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-[#4A554A]">Senha</span>
            <input type="password" value={s} onChange={(e) => setS(e.target.value)} autoComplete="current-password" placeholder="••••••••" className={inputCls} />
          </label>

          {erro && (
            <div role="alert" className="mb-4 rounded-lg border border-[#BA1A1A]/30 bg-[#F7E3E1] px-3 py-2 text-sm text-[#9A3B32]">{erro}</div>
          )}

          <button type="submit" disabled={carregando}
            className="w-full rounded-lg bg-[#1C4416] px-4 py-3 text-base font-bold text-[#F7F9F5] shadow-sm transition hover:bg-[#0F2E1E] disabled:cursor-not-allowed disabled:opacity-60">
            {carregando ? "Entrando…" : "Entrar"}
          </button>

          <div className="mt-4 text-center">
            <button type="button" onClick={() => setTrocar(true)} className="text-sm font-semibold text-[#1C4416] underline-offset-2 hover:underline">
              Trocar minha senha
            </button>
          </div>
        </form>

        <p className="mt-5 text-center text-sm text-[#4A554A]">Esqueceu a senha? Fale com o administrador.</p>
        <p className="mt-1 text-center text-sm text-[#4A554A]">Acesso restrito à equipe Tricampo · Botelhos/MG</p>
      </div>
      <InstallPrompt />
      <TrocarSenhaDialog open={trocar} onClose={() => setTrocar(false)} />
    </div>
  );
}
