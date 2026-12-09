import Link from "next/link";

/**
 * Logo horizontal (branca) do Governo de MS — vendorizada de
 * noticias.ms.gov.br. Precisa de fundo escuro/colorido pra aparecer
 * (fill #FEFEFE), por isso o wrapper usa o azul institucional
 * (--ds-color-brand-skyline, igual nos dois temas).
 */
export function SidebarLogo() {
  return (
    <Link
      href="/"
      aria-label="Plataforma de Analytics — SETDIG"
      style={{ background: "var(--ds-color-brand-skyline)" }}
      className="flex items-center justify-start md:justify-center px-4 h-[88px]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG vendorizado, sem otimização de imagem necessária */}
      <img src="/images/logo-ms-horizontal.svg" alt="Governo de Mato Grosso do Sul" className="sidebar-logo" />
    </Link>
  );
}
