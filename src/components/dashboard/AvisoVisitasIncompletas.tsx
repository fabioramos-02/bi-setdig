/** Desde 22/10/2026 o servidor de estatísticas só é alcançado pela rede interna
 * do Governo ou VPN: o acesso do cidadão não é contado (TFS #1384498). Tirar
 * este aviso quando a medição voltar a receber acessos de fora da rede. */
export function AvisoVisitasIncompletas({ alvo = "ao Portal", className = "mb-4" }: { alvo?: string; className?: string }) {
  return (
    <p
      role="note"
      className={`${className} bi-body rounded`}
      style={{
        background: "var(--ds-color-background-muted)",
        border: "1px solid var(--ds-color-warning, #d97706)",
        color: "var(--ds-color-text-primary)",
        padding: "var(--ds-spacing-12)",
      }}
    >
      <strong>Atenção: as visitas {alvo} estão incompletas desde 22/10/2026.</strong> A contagem só funciona dentro da
      rede interna do Governo ou por VPN, então quase todo acesso do cidadão fica de fora. Os números a partir dessa data
      não servem para medir uso nem para comparar com meses anteriores.
    </p>
  );
}
