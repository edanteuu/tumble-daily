import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FIELD_WIDTH,
  getDailyConfig,
  maxPossibleScore,
  scoreOf,
  settleDrop,
  towerHeightOf,
  type PlacedPiece,
} from './daily.ts';

describe('getDailyConfig', () => {
  it('is deterministic per date and differs across dates', () => {
    const a = getDailyConfig('2026-12-02');
    const b = getDailyConfig('2026-12-02');
    const c = getDailyConfig('2026-12-03');
    assert.deepEqual(a, b);
    assert.notDeepEqual(a.pieces.map((p) => p.kind), c.pieces.map((p) => p.kind));
  });

  it('always deals five distinct pieces and sane weather', () => {
    for (let d = 1; d <= 28; d++) {
      const cfg = getDailyConfig(`2026-12-${String(d).padStart(2, '0')}`);
      assert.equal(cfg.pieces.length, 5);
      assert.equal(new Set(cfg.pieces.map((p) => p.kind)).size, 5);
      assert.ok(cfg.platformWidth >= 44 && cfg.platformWidth <= 56);
      assert.ok(cfg.wind >= -3 && cfg.wind <= 3);
    }
  });
});

describe('settleDrop', () => {
  const cfg = getDailyConfig('2026-12-02');

  it('a centred first piece stands on the platform', () => {
    const spec = cfg.pieces[0]!;
    const centred = FIELD_WIDTH / 2 - spec.width / 2 - cfg.wind;
    const { placed } = settleDrop([], cfg, spec, centred);
    assert.equal(placed.standing, true);
    assert.equal(placed.baseY, 0);
  });

  it('a piece dropped fully off the platform falls', () => {
    const spec = cfg.pieces[0]!;
    const { placed } = settleDrop([], cfg, spec, 0);
    assert.equal(placed.standing, false);
  });

  it('stacking centred pieces builds height and a bounded score', () => {
    let tower: PlacedPiece[] = [];
    for (const spec of cfg.pieces) {
      const centred = FIELD_WIDTH / 2 - spec.width / 2 - cfg.wind;
      tower = [...tower, settleDrop(tower, cfg, spec, centred).placed];
    }
    assert.ok(towerHeightOf(tower) > 0);
    assert.ok(scoreOf(tower) <= maxPossibleScore(cfg));
    assert.ok(scoreOf(tower) >= towerHeightOf(tower));
  });

  it('wind shifts the landing position', () => {
    const windy = { ...cfg, wind: 3 };
    const spec = cfg.pieces[0]!;
    const { placed } = settleDrop([], windy, spec, 30);
    assert.equal(placed.x, 33);
  });
});
