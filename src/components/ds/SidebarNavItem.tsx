"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Item do menu lateral no padrão DS-MS (estilo em globals.css, `.sidebar-item`):
 * ícone + rótulo, azul institucional e faixa à esquerda no item ativo, foco visível.
 * Fica ativo também nas sub-rotas (ex.: /projeto-xvia/secretario, /sites/298).
 */
export function SidebarNavItem({
  rota,
  nome,
  icone,
  onClick,
}: {
  rota: string;
  nome: string;
  icone: string;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const ativo = pathname === rota || pathname.startsWith(`${rota}/`);

  return (
    <Link href={rota} onClick={onClick} aria-current={ativo ? "page" : undefined} className="sidebar-item">
      <span aria-hidden className="material-icons sidebar-item__icone">{icone}</span>
      <span className="sidebar-item__rotulo">{nome}</span>
    </Link>
  );
}
