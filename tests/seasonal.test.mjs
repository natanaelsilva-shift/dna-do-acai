import test from "node:test";
import assert from "node:assert/strict";
import { initialCatalog } from "@/data/menu";
import {
  buildSeason,
  formatCountdown,
  getCountdown,
  getSeasonForDate,
  resolveSeason,
  saoPauloTime,
} from "@/data/seasonal";

const at = (iso) => Date.parse(iso);

test("tema de festas segue a data de São Paulo, inclusive nas viradas", () => {
  assert.equal(getSeasonForDate(at("2026-11-30T23:59:59-03:00")), null);
  assert.deepEqual(getSeasonForDate(at("2026-12-01T00:00:00-03:00")), { id: "natal", year: 2026 });
  assert.deepEqual(getSeasonForDate(at("2026-12-25T23:59:59-03:00")), { id: "natal", year: 2026 });
  // 02h UTC do dia 26 ainda é dia 25 em São Paulo.
  assert.deepEqual(getSeasonForDate(at("2026-12-26T02:00:00Z")), { id: "natal", year: 2026 });
  assert.deepEqual(getSeasonForDate(at("2026-12-26T00:00:00-03:00")), { id: "ano-novo", year: 2026 });
  assert.deepEqual(getSeasonForDate(at("2027-01-01T00:00:00-03:00")), { id: "ano-novo", year: 2026 });
  assert.deepEqual(getSeasonForDate(at("2027-01-06T23:59:59-03:00")), { id: "ano-novo", year: 2026 });
  assert.equal(getSeasonForDate(at("2027-01-07T00:00:00-03:00")), null);
  assert.equal(getSeasonForDate(at("2027-07-15T12:00:00-03:00")), null);
});

test("pré-visualização ?festas= liga, troca e desliga o tema", () => {
  const july = at("2027-07-15T12:00:00-03:00");
  const december = at("2026-12-14T12:00:00-03:00");
  assert.equal(resolveSeason(december, "off"), null);
  assert.deepEqual(resolveSeason(december, undefined), { id: "natal", year: 2026 });
  assert.deepEqual(resolveSeason(december, "ano-novo"), { id: "ano-novo", year: 2026 });
  assert.deepEqual(resolveSeason(july, "natal"), { id: "natal", year: 2027 });
  assert.deepEqual(resolveSeason(at("2027-01-20T12:00:00-03:00"), ["ano-novo"]), { id: "ano-novo", year: 2026 });
  assert.equal(resolveSeason(july, "carnaval"), null);
});

test("sugestões das festas apontam para produtos ativos do catálogo", () => {
  for (const id of ["natal", "ano-novo"]) {
    const season = buildSeason({ id, year: 2026 });
    assert.ok(season.ideas.length >= 3);
    for (const idea of season.ideas) {
      const product = initialCatalog.products.find((item) => item.id === idea.productId);
      assert.ok(product, `${idea.productId} existe no catálogo`);
      assert.notEqual(product.active, false);
    }
  }
  assert.match(buildSeason({ id: "ano-novo", year: 2026 }).finalTitle, /2027/);
});

test("contagem regressiva para o Natal e o Ano Novo", () => {
  const natal = buildSeason({ id: "natal", year: 2026 });
  const anoNovo = buildSeason({ id: "ano-novo", year: 2026 });
  assert.equal(natal.countdownTarget, saoPauloTime(2026, 12, 25));
  assert.equal(anoNovo.countdownTarget, saoPauloTime(2027, 1, 1));
  assert.deepEqual(getCountdown(natal.countdownTarget, at("2026-12-14T14:30:00-03:00")), { done: false, days: 10, hours: 9, minutes: 30 });
  assert.equal(formatCountdown(natal, at("2026-12-14T14:30:00-03:00")), "Faltam 10 dias pro Natal");
  assert.equal(formatCountdown(natal, at("2026-12-23T20:00:00-03:00")), "Falta 1 dia pro Natal");
  assert.equal(formatCountdown(natal, at("2026-12-24T19:30:00-03:00")), "Faltam 4h30 pro Natal");
  assert.equal(formatCountdown(natal, at("2026-12-24T23:59:30-03:00")), "Faltam 1 min pro Natal");
  assert.equal(formatCountdown(natal, at("2026-12-25T10:00:00-03:00")), natal.countdownDone);
  assert.equal(formatCountdown(anoNovo, at("2026-12-31T22:00:00-03:00")), "Faltam 2h pra 2027");
  assert.equal(formatCountdown(anoNovo, at("2027-01-02T10:00:00-03:00")), anoNovo.countdownDone);
});
