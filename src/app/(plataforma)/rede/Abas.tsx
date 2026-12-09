"use client";

import { useState } from "react";
import { DataTable, type Coluna } from "@/components/dashboard/DataTable";
import { Select } from "@/components/dashboard/Select";
import { ENCONTROS, ROTULO_PTD, situacaoSmartPass, type DadosRede, type MarcosOrgao } from "@/lib/rede";
import { dataBR, Email, LinkOrgao, SemDados, Selo, textoSecundario } from "./comum";

const busca = (m: MarcosOrgao) => `${m.orgao.rotulo} ${m.orgao.sigla} ${m.orgao.nome}`;
const colOrgao: Coluna<MarcosOrgao> = {
  key: "orgao", label: "Órgão", sortable: true, sortValue: (m) => m.orgao.rotulo,
  render: (m) => <LinkOrgao sigla={m.orgao.sigla} rotulo={m.orgao.rotulo} />,
};
const simNao = (v: boolean, temPf: boolean) => (temPf ? <Selo estado={v ? "feito" : "falta"}>{v ? "Sim" : "Não"}</Selo> : <span style={textoSecundario}>–</span>);

/** Aba 2: pontos focais (só nome e e-mail institucional). */
export function PontosFocaisTab({ marcos }: { marcos: MarcosOrgao[] }) {
  const [indicacao, setIndicacao] = useState("");
  const [diario, setDiario] = useState("");
  const linhas = marcos.filter(
    (m) =>
      (!indicacao || (indicacao === "com") === m.temPontoFocal) &&
      (!diario || (diario === "sim") === m.publicadoDO),
  );
  const pessoa = (papel: "titular" | "suplente"): Coluna<MarcosOrgao> => ({
    key: papel, label: papel === "titular" ? "Titular" : "Suplente", sortable: true,
    sortValue: (m) => m[papel]?.nome ?? "",
    render: (m) => {
      const p = m[papel];
      return p ? <><span className="bi-body-small font-semibold">{p.nome}</span><Email p={p} /></> : <span className="bi-body-small" style={textoSecundario}>Sem indicação</span>;
    },
  });
  return (
    <div className="flex flex-col gap-4">
      <p className="bi-body" style={textoSecundario}>Quem cada órgão indicou para a Rede, com o e-mail institucional. A lista vem da planilha de pontos focais mantida pela SETDIG.</p>
      <div className="flex flex-wrap gap-3">
        <Select label="Indicação" value={indicacao} onChange={setIndicacao} todosLabel="Todos os órgãos"
          opcoes={[{ value: "com", label: "Com ponto focal" }, { value: "sem", label: "Sem ponto focal" }]} />
        <Select label="Nomeação no Diário Oficial" value={diario} onChange={setDiario} todosLabel="Todas"
          opcoes={[{ value: "sim", label: "Publicada" }, { value: "nao", label: "Não publicada" }]} />
      </div>
      <DataTable
        label="Órgãos"
        rows={linhas}
        rowKey={(m) => m.orgao.sigla}
        searchText={(m) => `${busca(m)} ${m.titular?.nome ?? ""} ${m.suplente?.nome ?? ""} ${m.titular?.email ?? ""} ${m.suplente?.email ?? ""}`}
        columns={[
          colOrgao, pessoa("titular"), pessoa("suplente"),
          { key: "do", label: "Nomeação no Diário Oficial", align: "center", sortable: true, sortValue: (m) => Number(m.publicadoDO), render: (m) => simNao(m.publicadoDO, m.temPontoFocal) },
          { key: "grupo", label: "No grupo da Rede", align: "center", sortable: true, sortValue: (m) => Number(m.noGrupo), render: (m) => simNao(m.noGrupo, m.temPontoFocal) },
        ]}
      />
    </div>
  );
}

/** Aba 3: presença dos órgãos nos encontros. */
export function EncontrosTab({ marcos, temPresenca }: { marcos: MarcosOrgao[]; temPresenca: boolean }) {
  if (!temPresenca) return <SemDados texto="A presença nos encontros ainda não foi lançada na planilha da Rede." />;
  return (
    <DataTable
      label="Órgãos"
      rows={marcos.filter((m) => !m.orgao.empresaPublica)}
      rowKey={(m) => m.orgao.sigla}
      searchText={busca}
      columns={[
        colOrgao,
        ...ENCONTROS.map((e): Coluna<MarcosOrgao> => ({
          key: e, label: e, align: "center", sortable: true, sortValue: (m) => Number(m.encontros.includes(e)),
          render: (m) => <Selo estado={m.encontros.includes(e) ? "feito" : "falta"}>{m.encontros.includes(e) ? "Foi" : "Não foi"}</Selo>,
        })),
      ]}
    />
  );
}

/** Aba 4: situação do Plano de Transformação Digital por órgão. */
export function PtdTab({ marcos, temPtd }: { marcos: MarcosOrgao[]; temPtd: boolean }) {
  if (!temPtd) return <SemDados texto="A situação dos planos de transformação digital ainda não foi lançada na planilha da Rede." />;
  return (
    <DataTable
      label="Órgãos"
      rows={marcos.filter((m) => !m.orgao.empresaPublica)}
      rowKey={(m) => m.orgao.sigla}
      searchText={(m) => `${busca(m)} ${ROTULO_PTD[m.ptd?.situacao ?? "sem_info"]}`}
      columns={[
        colOrgao,
        { key: "situacao", label: "Situação", sortable: true, sortValue: (m) => m.ptd?.situacao ?? "", render: (m) => <Selo estado={m.estados.ptd}>{ROTULO_PTD[m.ptd?.situacao ?? "sem_info"]}</Selo> },
        { key: "data", label: "Desde", render: (m) => <span className="bi-body-small">{m.ptd?.data ?? ""}</span> },
        { key: "link", label: "Documento", render: (m) => m.ptd?.link ? <a href={m.ptd.link} target="_blank" rel="noopener noreferrer" className="underline bi-body-small">abrir</a> : null },
      ]}
    />
  );
}

type LinhaLogin = { id: string; orgaoSigla: string | null; orgao: string; sistema: string; plataforma: "EDS" | "SmartPass"; situacao: string; emProducao: boolean };

/** Aba 5: login gov.br por sistema, pelo Controlador da EDS ou já no SmartPass. */
export function LoginTab({ d, rotulo }: { d: DadosRede; rotulo: Record<string, string> }) {
  const [plataforma, setPlataforma] = useState("");
  const sp = d.smartpass;
  const linhas: LinhaLogin[] = [
    ...(sp?.sistemas ?? []).map((s) => ({
      id: `sp/${s.orgao}/${s.sistema}`, orgaoSigla: null, orgao: s.orgaoNome ?? s.orgao.toUpperCase(), sistema: s.nome,
      plataforma: "SmartPass" as const, situacao: situacaoSmartPass(s, sp!.rotulos), emProducao: s.ambientes.prod.status === "liberado_producao",
    })),
    ...d.loginEds.map((l) => ({
      id: `eds/${l.orgao}/${l.sistema}`, orgaoSigla: l.orgaoSigla, orgao: l.orgaoSigla ? rotulo[l.orgaoSigla] ?? l.orgao : l.orgao, sistema: l.sistema,
      plataforma: "EDS" as const, situacao: "No login da EDS", emProducao: true,
    })),
  ].filter((l) => !plataforma || l.plataforma === plataforma);
  const qtdSp = sp?.sistemas.length ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <p className="bi-body" style={textoSecundario}>
        Sistemas dos órgãos com entrada pelo gov.br: {d.loginEds.length} pelo login da EDS e {qtdSp} migrando para o SmartPass, a nova plataforma de login.
      </p>
      <Select label="Plataforma" value={plataforma} onChange={setPlataforma} todosLabel="EDS e SmartPass"
        opcoes={[{ value: "EDS", label: "Login da EDS" }, { value: "SmartPass", label: "SmartPass" }]} />
      <DataTable
        label="Sistemas"
        rows={linhas}
        rowKey={(l) => l.id}
        pageSize={20}
        searchText={(l) => `${l.orgao} ${l.sistema} ${l.plataforma} ${l.situacao}`}
        columns={[
          { key: "orgao", label: "Órgão", sortable: true, sortValue: (l) => l.orgao, render: (l) => l.orgaoSigla ? <LinkOrgao sigla={l.orgaoSigla} rotulo={l.orgao} /> : <span className="bi-body-small font-semibold">{l.orgao}</span> },
          { key: "sistema", label: "Sistema", sortable: true, sortValue: (l) => l.sistema, render: (l) => <span className="bi-body-small">{l.sistema}</span> },
          { key: "plataforma", label: "Plataforma", sortable: true, sortValue: (l) => l.plataforma, render: (l) => <span className="bi-body-small">{l.plataforma === "EDS" ? "Login da EDS" : "SmartPass"}</span> },
          { key: "situacao", label: "Situação", render: (l) => <Selo estado={l.emProducao ? "feito" : "andamento"}>{l.situacao}</Selo> },
        ]}
      />
      <p className="bi-caption" style={textoSecundario}>
        Login da EDS: lista do manual do Controlador de 07/2024, pode estar desatualizada. SmartPass: situação de {dataBR(sp?.geradoEm ?? null)}.
      </p>
    </div>
  );
}
