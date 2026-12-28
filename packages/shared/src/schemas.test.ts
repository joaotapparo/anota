import { describe, expect, it } from "vitest";
import {
  AreaCriacaoSchema,
  AreaPatchSchema,
  AreaSchema,
  HabitoCheckSchema,
  HabitoSchema,
  IsoSchema,
  ProjetoCriacaoSchema,
  ProjetoPatchSchema,
  ProjetoSchema,
  RecorrenciaSchema,
  RegistroCriacaoSchema,
  RegistroMetaPatchSchema,
  RegistroMetaSchema,
  RegistroPatchSchema,
  RegistroSchema,
  TarefaCriacaoSchema,
  TarefaPatchSchema,
  TarefaSchema,
  Uuidv7Schema,
} from "./schemas";
import { SyncPushSchema } from "./sync";

const FINANCAS_VAZIAS = { accounts: [], categories: [], transactions: [], budgets: [], recurring_transactions: [], balance_adjustments: [], shopping_items: [], task_details: [], day_plans: [], career_worlds: [], career_phases: [], career_jobs: [], career_requirements: [], career_goals: [], career_targets: [], career_search: [] };

const ID = "01a283df-9e00-7000-8000-000000000006";
const OUTRO_ID = "01a283df-9e00-7000-8000-000000000007";
const ID_V4 = "550e8400-e29b-41d4-a716-446655440000";
const AGORA = "2026-12-17T12:00:00.000Z";

const AREA = {
  id: ID,
  name: "Nome",
  sort: 0,
  created_at: AGORA,
  updated_at: AGORA,
  deleted_at: null,
};

const PROJETO = {
  id: OUTRO_ID,
  name: "Nome",
  area_id: null,
  notes: "",
  archived: false,
  created_at: AGORA,
  updated_at: AGORA,
  deleted_at: null,
};

const TAREFA = {
  id: ID,
  title: "Título",
  notes: "",
  area_id: null,
  project_id: null,
  inbox: true,
  pinned: false,
  due_at: null,
  recurrence: null,
  series_id: null,
  series_idx: null,
  status: "open",
  completed_at: null,
  created_at: AGORA,
  updated_at: AGORA,
  deleted_at: null,
};

describe("IsoSchema", () => {
  it("aceita o formato canônico com data real", () => {
    expect(IsoSchema.safeParse(AGORA).success).toBe(true);
    expect(IsoSchema.safeParse("1970-01-01T00:00:00.000Z").success).toBe(true);
  });

  it("rejeita sem milissegundos, com offset, data impossível e lixo", () => {
    expect(IsoSchema.safeParse("2026-12-17T12:00:00Z").success).toBe(false);
    expect(IsoSchema.safeParse("2026-12-17T12:00:00.000-03:00").success).toBe(false);
    expect(IsoSchema.safeParse("2026-02-30T00:00:00.000Z").success).toBe(false);
    expect(IsoSchema.safeParse("amanhã 9h").success).toBe(false);
  });
});

describe("Uuidv7Schema", () => {
  it("aceita UUIDv7 em minúsculas", () => {
    expect(Uuidv7Schema.safeParse(ID).success).toBe(true);
  });

  it("rejeita UUIDv4, maiúscula e sem hífen", () => {
    expect(Uuidv7Schema.safeParse(ID_V4).success).toBe(false);
    expect(Uuidv7Schema.safeParse(ID.toUpperCase()).success).toBe(false);
    expect(Uuidv7Schema.safeParse(ID.replaceAll("-", "")).success).toBe(false);
  });
});

describe("RecorrenciaSchema", () => {
  it("aceita diária, semanal e mensal", () => {
    expect(RecorrenciaSchema.safeParse("daily").success).toBe(true);
    expect(RecorrenciaSchema.safeParse("weekly:SUN").success).toBe(true);
    expect(RecorrenciaSchema.safeParse("monthly:31").success).toBe(true);
    expect(RecorrenciaSchema.safeParse("monthly:1").success).toBe(true);
  });

  it("rejeita formatos malformados", () => {
    expect(RecorrenciaSchema.safeParse("weekly:XXX").success).toBe(false);
    expect(RecorrenciaSchema.safeParse("monthly:0").success).toBe(false);
    expect(RecorrenciaSchema.safeParse("monthly:32").success).toBe(false);
    expect(RecorrenciaSchema.safeParse("semanal").success).toBe(false);
  });
});

describe("AreaSchema", () => {
  it("aceita o registro completo", () => {
    expect(AreaSchema.safeParse(AREA).success).toBe(true);
    expect(AreaSchema.safeParse({ ...AREA, deleted_at: AGORA }).success).toBe(true);
  });

  it("apara espaços do nome", () => {
    const resultado = AreaSchema.safeParse({ ...AREA, name: "  Nome  " });
    expect(resultado.success).toBe(true);
    if (resultado.success) expect(resultado.data.name).toBe("Nome");
  });

  it("rejeita chave desconhecida", () => {
    expect(AreaSchema.safeParse({ ...AREA, extra: 1 }).success).toBe(false);
  });

  it("rejeita sort negativo, fracionário e fora do teto", () => {
    expect(AreaSchema.safeParse({ ...AREA, sort: -1 }).success).toBe(false);
    expect(AreaSchema.safeParse({ ...AREA, sort: 1.5 }).success).toBe(false);
    expect(AreaSchema.safeParse({ ...AREA, sort: 1_000_001 }).success).toBe(false);
  });

  it("rejeita nome vazio ou só espaços", () => {
    expect(AreaSchema.safeParse({ ...AREA, name: "" }).success).toBe(false);
    expect(AreaSchema.safeParse({ ...AREA, name: "   " }).success).toBe(false);
  });
});

describe("ProjetoSchema", () => {
  it("aceita o registro completo com e sem área", () => {
    expect(ProjetoSchema.safeParse(PROJETO).success).toBe(true);
    expect(ProjetoSchema.safeParse({ ...PROJETO, area_id: ID, notes: "Notas", archived: true, deleted_at: AGORA }).success).toBe(true);
  });

  it("rejeita chave desconhecida", () => {
    expect(ProjetoSchema.safeParse({ ...PROJETO, status: "open" }).success).toBe(false);
  });

  it("rejeita nome vazio", () => {
    expect(ProjetoSchema.safeParse({ ...PROJETO, name: "" }).success).toBe(false);
  });

  it("rejeita area_id que não é UUIDv7", () => {
    expect(ProjetoSchema.safeParse({ ...PROJETO, area_id: ID_V4 }).success).toBe(false);
    expect(ProjetoSchema.safeParse({ ...PROJETO, area_id: "abc" }).success).toBe(false);
  });
});

describe("TarefaSchema", () => {
  it("aceita as três formas de recorrência com a série coerente", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "daily", series_id: ID, series_idx: 0 }).success).toBe(true);
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "weekly:SUN", series_id: OUTRO_ID, series_idx: 3 }).success).toBe(true);
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "monthly:31", series_id: ID, series_idx: 11 }).success).toBe(true);
  });

  it("aceita tarefa sem recorrência, sem conclusão e sem deleção", () => {
    expect(TarefaSchema.safeParse(TAREFA).success).toBe(true);
    expect(TarefaSchema.safeParse({ ...TAREFA, area_id: ID, project_id: OUTRO_ID, inbox: false, pinned: true, due_at: AGORA, deleted_at: AGORA }).success).toBe(true);
  });

  it("aceita tarefa concluída", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, status: "done", completed_at: AGORA }).success).toBe(true);
  });

  it("rejeita chave desconhecida", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, extra: true }).success).toBe(false);
  });

  it("rejeita id que não é UUIDv7", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, id: ID_V4 }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, id: ID.toUpperCase() }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, id: ID.replaceAll("-", "") }).success).toBe(false);
  });

  it("rejeita ISO sem milissegundos, com offset ou data impossível", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, due_at: "2026-12-17T12:00:00Z" }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, due_at: "2026-12-17T12:00:00.000-03:00" }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, created_at: "2026-02-30T00:00:00.000Z" }).success).toBe(false);
  });

  it("rejeita recorrência sem série completa", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "daily" }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "daily", series_id: ID }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "daily", series_idx: 0 }).success).toBe(false);
  });

  it("rejeita série sem recorrência", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, series_id: ID, series_idx: 0 }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, series_id: ID }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, series_idx: 0 }).success).toBe(false);
  });

  it("rejeita conclusão incoerente com o status", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, status: "done" }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, completed_at: AGORA }).success).toBe(false);
  });

  it("rejeita título vazio, só espaços ou com 501 caracteres", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, title: "" }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, title: "   " }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, title: "a".repeat(501) }).success).toBe(false);
  });

  it("rejeita recorrência malformada", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "weekly:XXX", series_id: ID, series_idx: 0 }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "monthly:0", series_id: ID, series_idx: 0 }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "monthly:32", series_id: ID, series_idx: 0 }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "semanal", series_id: ID, series_idx: 0 }).success).toBe(false);
  });

  it("rejeita series_idx negativo ou fracionário", () => {
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "daily", series_id: ID, series_idx: -1 }).success).toBe(false);
    expect(TarefaSchema.safeParse({ ...TAREFA, recurrence: "daily", series_id: ID, series_idx: 0.5 }).success).toBe(false);
  });
});

describe("TarefaCriacaoSchema", () => {
  it("aplica os padrões com só id e título", () => {
    const resultado = TarefaCriacaoSchema.safeParse({ id: ID, title: "Título" });
    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data).toEqual({
        id: ID,
        title: "Título",
        notes: "",
        area_id: null,
        project_id: null,
        inbox: true,
        pinned: false,
        due_at: null,
        recurrence: null,
      });
    }
  });

  it("aceita nulos explícitos e campos preenchidos", () => {
    expect(TarefaCriacaoSchema.safeParse({ id: ID, title: "Título", area_id: null, project_id: null, due_at: null, recurrence: null }).success).toBe(true);
    expect(TarefaCriacaoSchema.safeParse({ id: ID, title: "Título", area_id: OUTRO_ID, project_id: ID, notes: "Notas", inbox: false, pinned: true, due_at: AGORA, recurrence: "daily" }).success).toBe(true);
  });

  it("rejeita chave desconhecida", () => {
    expect(TarefaCriacaoSchema.safeParse({ id: ID, title: "Título", status: "open" }).success).toBe(false);
    expect(TarefaCriacaoSchema.safeParse({ id: ID, title: "Título", created_at: AGORA }).success).toBe(false);
    expect(TarefaCriacaoSchema.safeParse({ id: ID, title: "Título", series_id: ID }).success).toBe(false);
  });

  it("rejeita título vazio e id inválido", () => {
    expect(TarefaCriacaoSchema.safeParse({ id: ID, title: "  " }).success).toBe(false);
    expect(TarefaCriacaoSchema.safeParse({ id: ID_V4, title: "Título" }).success).toBe(false);
  });
});

describe("ProjetoCriacaoSchema", () => {
  it("aplica os padrões com só id e nome", () => {
    const resultado = ProjetoCriacaoSchema.safeParse({ id: ID, name: "Nome" });
    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data).toEqual({ id: ID, name: "Nome", area_id: null, notes: "", archived: false });
    }
  });

  it("aceita área nula explícita e área preenchida", () => {
    expect(ProjetoCriacaoSchema.safeParse({ id: ID, name: "Nome", area_id: null }).success).toBe(true);
    expect(ProjetoCriacaoSchema.safeParse({ id: ID, name: "Nome", area_id: OUTRO_ID, notes: "Notas", archived: true }).success).toBe(true);
  });

  it("rejeita chave desconhecida e nome vazio", () => {
    expect(ProjetoCriacaoSchema.safeParse({ id: ID, name: "Nome", created_at: AGORA }).success).toBe(false);
    expect(ProjetoCriacaoSchema.safeParse({ id: ID, name: " " }).success).toBe(false);
  });
});

describe("AreaCriacaoSchema", () => {
  it("aceita id e nome, com ou sem sort", () => {
    const semSort = AreaCriacaoSchema.safeParse({ id: ID, name: "Nome" });
    expect(semSort.success).toBe(true);
    if (semSort.success) expect(semSort.data.sort).toBeUndefined();
    expect(AreaCriacaoSchema.safeParse({ id: ID, name: "Nome", sort: 5 }).success).toBe(true);
  });

  it("rejeita chave desconhecida, nome vazio e sort inválido", () => {
    expect(AreaCriacaoSchema.safeParse({ id: ID, name: "Nome", created_at: AGORA }).success).toBe(false);
    expect(AreaCriacaoSchema.safeParse({ id: ID, name: "" }).success).toBe(false);
    expect(AreaCriacaoSchema.safeParse({ id: ID, name: "Nome", sort: -1 }).success).toBe(false);
  });
});

describe("AreaPatchSchema", () => {
  it("aceita um campo só", () => {
    expect(AreaPatchSchema.safeParse({ name: "Nome" }).success).toBe(true);
    expect(AreaPatchSchema.safeParse({ sort: 5 }).success).toBe(true);
  });

  it("rejeita objeto vazio", () => {
    expect(AreaPatchSchema.safeParse({}).success).toBe(false);
  });

  it("rejeita campo imutável ou desconhecido", () => {
    expect(AreaPatchSchema.safeParse({ id: ID }).success).toBe(false);
    expect(AreaPatchSchema.safeParse({ created_at: AGORA }).success).toBe(false);
  });

  it("rejeita valores inválidos", () => {
    expect(AreaPatchSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(AreaPatchSchema.safeParse({ sort: 1.5 }).success).toBe(false);
  });
});

describe("ProjetoPatchSchema", () => {
  it("aceita um campo só e nulo explícito", () => {
    expect(ProjetoPatchSchema.safeParse({ archived: true }).success).toBe(true);
    expect(ProjetoPatchSchema.safeParse({ area_id: null }).success).toBe(true);
    expect(ProjetoPatchSchema.safeParse({ area_id: OUTRO_ID, notes: "Notas" }).success).toBe(true);
  });

  it("rejeita objeto vazio", () => {
    expect(ProjetoPatchSchema.safeParse({}).success).toBe(false);
  });

  it("rejeita campo imutável ou desconhecido", () => {
    expect(ProjetoPatchSchema.safeParse({ id: ID }).success).toBe(false);
    expect(ProjetoPatchSchema.safeParse({ status: "done" }).success).toBe(false);
  });
});

describe("TarefaPatchSchema", () => {
  it("aceita um campo só e nulos explícitos", () => {
    expect(TarefaPatchSchema.safeParse({ title: "Novo título" }).success).toBe(true);
    expect(TarefaPatchSchema.safeParse({ due_at: null }).success).toBe(true);
    expect(TarefaPatchSchema.safeParse({ recurrence: null }).success).toBe(true);
    expect(TarefaPatchSchema.safeParse({ recurrence: "weekly:MON" }).success).toBe(true);
    expect(TarefaPatchSchema.safeParse({ area_id: null, project_id: OUTRO_ID, inbox: false, pinned: true }).success).toBe(true);
  });

  it("rejeita objeto vazio", () => {
    expect(TarefaPatchSchema.safeParse({}).success).toBe(false);
  });

  it("rejeita campos imutáveis", () => {
    expect(TarefaPatchSchema.safeParse({ id: ID }).success).toBe(false);
    expect(TarefaPatchSchema.safeParse({ status: "done" }).success).toBe(false);
    expect(TarefaPatchSchema.safeParse({ series_id: ID }).success).toBe(false);
    expect(TarefaPatchSchema.safeParse({ series_idx: 0 }).success).toBe(false);
    expect(TarefaPatchSchema.safeParse({ completed_at: AGORA }).success).toBe(false);
    expect(TarefaPatchSchema.safeParse({ created_at: AGORA }).success).toBe(false);
    expect(TarefaPatchSchema.safeParse({ deleted_at: AGORA }).success).toBe(false);
  });

  it("rejeita título só espaços", () => {
    expect(TarefaPatchSchema.safeParse({ title: "  " }).success).toBe(false);
  });
});

describe("SyncPushSchema", () => {
  it("aceita o objeto com as três listas", () => {
    expect(SyncPushSchema.safeParse({ areas: [AREA], projects: [PROJETO], tasks: [TAREFA] }).success).toBe(true);
    expect(SyncPushSchema.safeParse({ areas: [], projects: [], tasks: [] }).success).toBe(true);
  });

  it("trata coleção ausente como lista vazia", () => {
    expect(SyncPushSchema.parse({})).toEqual({ areas: [], projects: [], tasks: [], habits: [], habit_checks: [], registros: [], registro_metas: [], ...FINANCAS_VAZIAS });
    expect(SyncPushSchema.parse({ tasks: [TAREFA] })).toEqual({ areas: [], projects: [], tasks: [TAREFA], habits: [], habit_checks: [], registros: [], registro_metas: [], ...FINANCAS_VAZIAS });
  });

  it("rejeita item inválido nas listas", () => {
    expect(SyncPushSchema.safeParse({ areas: [AREA], projects: [PROJETO], tasks: [{ ...TAREFA, status: "done" }] }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ areas: [{ ...AREA, sort: -1 }], projects: [], tasks: [] }).success).toBe(false);
  });

  it("rejeita chave desconhecida", () => {
    expect(SyncPushSchema.safeParse({ areas: [], projects: [], tasks: [], deletes: [] }).success).toBe(false);
  });

  it("rejeita lista acima de 2000 itens", () => {
    const muitas = Array.from({ length: 2001 }, () => TAREFA);
    expect(SyncPushSchema.safeParse({ areas: [], projects: [], tasks: muitas }).success).toBe(false);
    const limite = Array.from({ length: 2000 }, () => TAREFA);
    expect(SyncPushSchema.safeParse({ areas: [], projects: [], tasks: limite }).success).toBe(true);
  });

  it("aceita hábito e check válidos no push", () => {
    const habito = HabitoSchema.parse({ id: ID, title: "Lavar louça", notes: "", area_id: null, frequency: "weekly:MON,WED,FRI", archived: false, created_at: AGORA, updated_at: AGORA, deleted_at: null });
    const check = HabitoCheckSchema.parse({ id: ID, habit_id: ID, day: "2026-12-18", created_at: AGORA, updated_at: AGORA, deleted_at: null });
    expect(SyncPushSchema.parse({ habits: [habito], habit_checks: [check] })).toMatchObject({ habits: [habito], habit_checks: [check] });
    expect(SyncPushSchema.safeParse({ habit_checks: [Array(10_001).fill(check)] }).success).toBe(false);
  });
});

describe("RegistroSchema", () => {
  const registro = { id: ID, kind: "agua", value: 250, unit: "ml", notes: "Após o almoço", day: "2026-12-19", recorded_at: AGORA, created_at: AGORA, updated_at: AGORA, deleted_at: null };
  const meta = { id: OUTRO_ID, kind: "agua", goal: 2000, created_at: AGORA, updated_at: AGORA, deleted_at: null };

  it("aceita registro e meta válidos no push, inclusive só nota e tombstone", () => {
    expect(SyncPushSchema.parse({ registros: [registro], registro_metas: [meta] })).toMatchObject({ registros: [registro], registro_metas: [meta] });
    expect(RegistroSchema.safeParse({ ...registro, value: null, unit: null, recorded_at: null }).success).toBe(true);
    expect(RegistroSchema.safeParse({ ...registro, value: 0, deleted_at: AGORA }).success).toBe(true);
  });

  it("recusa kind inválido, day inválido e valor negativo", () => {
    expect(SyncPushSchema.safeParse({ registros: [{ ...registro, kind: "peso" }] }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ registros: [{ ...registro, day: "2026-02-30" }] }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ registros: [{ ...registro, day: "19/12/2026" }] }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ registros: [{ ...registro, value: -1 }] }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ registros: [{ ...registro, unit: "" }] }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ registro_metas: [{ ...meta, kind: "peso" }] }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ registro_metas: [{ ...meta, goal: -1 }] }).success).toBe(false);
  });

  it("recusa value ausente no push e passa dos tetos de tamanho", () => {
    expect(RegistroMetaSchema.safeParse(meta).success).toBe(true);
    const semValor: Record<string, unknown> = { ...registro };
    delete semValor.value;
    expect(SyncPushSchema.safeParse({ registros: [semValor] }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ registros: new Array(20_001).fill(registro) }).success).toBe(false);
    expect(SyncPushSchema.safeParse({ registro_metas: new Array(101).fill(meta) }).success).toBe(false);
  });

  it("criação aplica os padrões e os patches não aceitam kind nem day", () => {
    expect(RegistroCriacaoSchema.parse({ id: ID, kind: "agua", value: 250, unit: "ml", day: "2026-12-19" })).toMatchObject({ notes: "", recorded_at: null });
    expect(RegistroCriacaoSchema.safeParse({ id: ID, kind: "agua", value: 250, day: "2026-12-19" }).success).toBe(false);
    expect(RegistroPatchSchema.safeParse({ value: 300, notes: "ok", recorded_at: null, unit: null }).success).toBe(true);
    expect(RegistroPatchSchema.safeParse({}).success).toBe(false);
    expect(RegistroPatchSchema.safeParse({ kind: "agua" }).success).toBe(false);
    expect(RegistroPatchSchema.safeParse({ day: "2026-12-19" }).success).toBe(false);
    expect(RegistroPatchSchema.safeParse({ value: -1 }).success).toBe(false);
    expect(RegistroMetaPatchSchema.safeParse({ goal: 2500 }).success).toBe(true);
    expect(RegistroMetaPatchSchema.safeParse({ goal: -1 }).success).toBe(false);
  });
});
