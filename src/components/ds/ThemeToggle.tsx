"use client";

import { useTheme } from "next-themes";
import { useMounted } from "@/lib/use-mounted";

/**
 * Troca de tema no padrão DS-MS: ícone + texto, sem emoji.
 * - `cabecalho` (padrão): sobre fundo azul institucional (página inicial).
 * - `menu`: item do menu lateral, sobre fundo claro/escuro do tema.
 */
export function ThemeToggle({ variante = "cabecalho" }: { variante?: "cabecalho" | "menu" }) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  if (!mounted) return null;

  const isDark = theme === "dark";
  const icone = isDark ? "light_mode" : "dark_mode";
  const rotulo = isDark ? "Tema claro" : "Tema escuro";
  const acao = isDark ? "Ativar tema claro" : "Ativar tema escuro";
  const trocar = () => setTheme(isDark ? "light" : "dark");

  if (variante === "menu") {
    return (
      <button type="button" onClick={trocar} aria-label={acao} className="sidebar-item sidebar-item--botao">
        <span aria-hidden className="material-icons sidebar-item__icone">{icone}</span>
        <span className="sidebar-item__rotulo">{rotulo}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={trocar}
      aria-label={acao}
      className="inline-flex items-center"
      style={{
        gap: "var(--ds-spacing-8)",
        border: "1px solid var(--ds-color-alpha-light-50)",
        borderRadius: "var(--ds-radius-sm)",
        padding: "var(--ds-spacing-8) var(--ds-spacing-12)",
        background: "transparent",
        color: "var(--ds-color-white)",
        fontFamily: "var(--ds-font-family-body)",
        fontSize: "var(--ds-font-size-sm)",
        cursor: "pointer",
      }}
    >
      <span aria-hidden className="material-icons" style={{ fontSize: 18 }}>{icone}</span>
      {rotulo}
    </button>
  );
}
