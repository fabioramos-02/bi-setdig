/**
 * Cache em memória do processo para as consultas ao vivo (Matomo, GA4, TFS, bancos).
 * Evita repetir a mesma consulta a cada visita. Fica só na RAM: some ao reiniciar
 * e nunca grava em disco. Guarda a Promise, então visitas simultâneas dividem
 * a mesma consulta. Falha não fica guardada: a próxima visita tenta de novo.
 */
const VALIDADE_MS = 15 * 60 * 1000;
const MAX_CHAVES = 500;

type Entrada = { ate: number; valor: Promise<unknown>; em: Date };
const memoria = new Map<string, Entrada>();

export function emCache<T>(chave: string, buscar: () => Promise<T>, validadeMs = VALIDADE_MS): Promise<T> {
  const agora = Date.now();
  const atual = memoria.get(chave);
  if (atual && atual.ate > agora) return atual.valor as Promise<T>;

  const valor = buscar();
  memoria.set(chave, { ate: agora + validadeMs, valor, em: new Date(agora) });
  // Só apaga se a entrada ainda for esta: uma consulta antiga que falha depois não derruba a nova.
  valor.catch(() => {
    if (memoria.get(chave)?.valor === valor) memoria.delete(chave);
  });
  // Map mantém ordem de inserção: o primeiro é o mais antigo.
  while (memoria.size > MAX_CHAVES) memoria.delete(memoria.keys().next().value as string);
  return valor;
}

/** Quando a consulta guardada em `chave` foi feita (para o rótulo "Atualizado às…"). */
export function consultadoEm(chave: string): Date | null {
  return memoria.get(chave)?.em ?? null;
}
