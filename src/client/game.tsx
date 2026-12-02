import './index.css';

import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { context, navigateTo, showToast } from '@devvit/web/client';
import {
  FIELD_WIDTH,
  scoreOf,
  settleDrop,
  towerHeightOf,
  type PlacedPiece,
} from '../shared/daily';
import type { InitResponse, ScoreResponse } from '../shared/api';
import { PieceArt } from './components/PieceArt';

const VIEW_H = 130; // svg units tall; tower max ~110

type Phase = 'loading' | 'aiming' | 'falling' | 'done';

const App = () => {
  const [init, setInit] = useState<InitResponse | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [tower, setTower] = useState<PlacedPiece[]>([]);
  const [pieceIdx, setPieceIdx] = useState(0);
  const [aimX, setAimX] = useState(35);
  const [fallY, setFallY] = useState(0);
  const [result, setResult] = useState<ScoreResponse | null>(null);
  const [practice, setPractice] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fieldRef = useRef<SVGSVGElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    fetch('/api/init')
      .then((r) => r.json())
      .then((data: InitResponse) => {
        setInit(data);
        setPractice(data.myScore !== null);
        setPhase('aiming');
      })
      .catch(() => setError('Could not load today\'s game. Pull to retry.'));
  }, []);

  const config = init?.config;
  const current = config?.pieces[pieceIdx];
  const height = towerHeightOf(tower);
  const liveScore = useMemo(() => scoreOf(tower), [tower]);

  const aimFromPointer = useCallback(
    (clientX: number) => {
      const el = fieldRef.current;
      if (!el || !current) return;
      const rect = el.getBoundingClientRect();
      const units = ((clientX - rect.left) / rect.width) * FIELD_WIDTH;
      setAimX(
        Math.max(0, Math.min(FIELD_WIDTH - current.width, units - current.width / 2))
      );
    },
    [current]
  );

  const finishRun = useCallback(
    async (finalTower: PlacedPiece[]) => {
      setPhase('done');
      const score = scoreOf(finalTower);
      const standing = finalTower.filter((p) => p.standing).length;
      if (practice) return;
      try {
        const res = await fetch('/api/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ score, standing }),
        });
        const data: ScoreResponse = await res.json();
        setResult(data);
      } catch {
        setError('Score could not be saved — your tower still counts here.');
      }
    },
    [practice]
  );

  const drop = useCallback(() => {
    if (!config || !current || phase !== 'aiming') return;
    const { placed } = settleDrop(tower, config, current, aimX);
    setPhase('falling');
    const startTop = VIEW_H - current.height - 4;
    const endTop = placed.baseY + current.height;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 380);
      const eased = k * k;
      setFallY(startTop + (endTop - startTop) * eased);
      if (k < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        const next = [...tower, placed];
        setTower(next);
        setFeedback(
          !placed.standing
            ? 'It tumbled off!'
            : Math.abs(placed.tiltDeg) < 1.5
              ? 'Perfect landing!'
              : Math.abs(placed.tiltDeg) < 5
                ? 'Steady…'
                : 'Wobbly!'
        );
        window.setTimeout(() => setFeedback(null), 1600);
        if (pieceIdx + 1 >= config.pieces.length) {
          void finishRun(next);
        } else {
          setPieceIdx(pieceIdx + 1);
          setAimX(35);
          setPhase('aiming');
        }
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, [aimX, config, current, finishRun, phase, pieceIdx, tower]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'aiming' || !current) return;
      if (e.key === 'ArrowLeft')
        setAimX((x) => Math.max(0, x - 2));
      if (e.key === 'ArrowRight')
        setAimX((x) => Math.min(FIELD_WIDTH - current.width, x + 2));
      if (e.key === ' ') {
        e.preventDefault();
        drop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, drop, phase]);

  const restartPractice = () => {
    setTower([]);
    setPieceIdx(0);
    setAimX(35);
    setPractice(true);
    setPhase('aiming');
  };

  if (error && !init) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6ead8] p-6 text-center text-[#3d2b1f]">
        <p className="text-base font-medium">{error}</p>
      </div>
    );
  }
  if (!config || phase === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6ead8] text-[#3d2b1f]">
        <p className="animate-pulse text-base font-semibold">Setting up today&apos;s stack…</p>
      </div>
    );
  }

  const platLeft = (FIELD_WIDTH - config.platformWidth) / 2;
  const dateLabel = new Date(`${config.date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const windLabel =
    config.wind === 0
      ? 'No wind today'
      : `Wind ${config.wind > 0 ? '→' : '←'} ${Math.abs(config.wind)}`;

  const shareText = () => {
    const pct = result?.percentile ?? init.myPercentile;
    const streak = result?.streak ?? init.streak;
    const score = result?.bestScore ?? init.myScore ?? liveScore;
    return `Tumble Daily ${dateLabel} — ${score} cm 🏗️${
      pct !== null && pct !== undefined ? ` taller than ${pct}% of today's builders` : ''
    }${streak > 1 ? ` · ${streak}-day streak` : ''}`;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f6ead8] text-[#3d2b1f]">
      <header className="px-4 pt-3">
        <div className="flex items-baseline justify-between">
          <h1 className="text-xl font-black tracking-tight">Tumble Daily</h1>
          <span className="text-sm font-semibold text-[#8a6a4f]">{dateLabel}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-[#6d5138]">
          <span>{windLabel}</span>
          <span aria-label="players today">👥 {result?.playersToday ?? init.playersToday} builders today</span>
          {(result?.streak ?? init.streak) > 0 && (
            <span aria-label="streak">🔥 {result?.streak ?? init.streak}-day streak</span>
          )}
          {practice && phase !== 'done' && <span className="rounded bg-[#e8d5b5] px-1.5 py-0.5">Practice — today&apos;s score is saved</span>}
        </div>
        <div className="mt-2 flex items-center gap-1.5" aria-label="today's pieces">
          {config.pieces.map((p, i) => (
            <div
              key={p.kind}
              className={`flex h-9 flex-1 items-center justify-center rounded-lg border-2 ${
                i === pieceIdx && phase !== 'done'
                  ? 'border-[#b5533c] bg-white'
                  : i < pieceIdx || phase === 'done'
                    ? 'border-transparent bg-[#e8d5b5] opacity-50'
                    : 'border-transparent bg-white/60'
              }`}
              title={p.label}
            >
              <PieceArt kind={p.kind} color={p.color} className="h-6 w-10" />
            </div>
          ))}
        </div>
      </header>

      <main className="flex flex-1 flex-col px-4 pb-3">
        <svg
          ref={fieldRef}
          viewBox={`0 0 ${FIELD_WIDTH} ${VIEW_H}`}
          className="mt-2 max-h-[54vh] w-full flex-1 touch-none select-none rounded-2xl bg-gradient-to-b from-[#fdf6e9] to-[#f1dfc2] shadow-inner"
          role="application"
          aria-label="Stacking field. Drag to aim, then press Drop."
          onPointerDown={(e) => {
            (e.target as Element).setPointerCapture?.(e.pointerId);
            aimFromPointer(e.clientX);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0) aimFromPointer(e.clientX);
          }}
        >
          {/* height ruler */}
          {[20, 40, 60, 80, 100].map((h) => (
            <g key={h}>
              <line x1="0" x2={FIELD_WIDTH} y1={VIEW_H - h} y2={VIEW_H - h} stroke="#d9c39a" strokeWidth="0.4" strokeDasharray="2 2" />
              <text x="1.5" y={VIEW_H - h - 1} fontSize="3.2" fill="#a07c55">{h}cm</text>
            </g>
          ))}
          {/* platform */}
          <rect x={platLeft} y={VIEW_H - 3} width={config.platformWidth} height="3" rx="1" fill="#8a5a33" />
          <rect x={platLeft + 2} y={VIEW_H - 1.2} width={config.platformWidth - 4} height="1.2" fill="#6d4525" />
          {/* tower */}
          {tower.map((p, i) => (
            <g
              key={i}
              transform={`translate(${p.x} ${p.standing ? VIEW_H - p.baseY - p.spec.height : VIEW_H - p.spec.height - 1}) rotate(${p.tiltDeg} ${p.spec.width / 2} ${p.spec.height})`}
              opacity={p.standing ? 1 : 0.4}
              style={{ transition: 'transform 0.35s ease-out' }}
            >
              <foreignObject width={p.spec.width} height={p.spec.height}>
                <PieceArt kind={p.spec.kind} color={p.spec.color} className="h-full w-full" />
              </foreignObject>
            </g>
          ))}
          {/* aiming piece + ghost */}
          {phase === 'aiming' && current && (
            <>
              <rect
                x={aimX}
                y={VIEW_H - height - current.height}
                width={current.width}
                height={current.height}
                fill="none"
                stroke="#b5533c"
                strokeWidth="0.7"
                strokeDasharray="2 1.6"
                rx="1.5"
              />
              <line x1={aimX + current.width / 2} x2={aimX + current.width / 2} y1={8} y2={VIEW_H - height - current.height} stroke="#b5533c" strokeWidth="0.4" strokeDasharray="1.5 2" opacity="0.6" />
              <g transform={`translate(${aimX} 2)`}>
                <foreignObject width={current.width} height={current.height}>
                  <PieceArt kind={current.kind} color={current.color} className="h-full w-full" />
                </foreignObject>
              </g>
            </>
          )}
          {phase === 'falling' && current && (
            <g transform={`translate(${aimX + config.wind} ${VIEW_H - fallY})`}>
              <foreignObject width={current.width} height={current.height}>
                <PieceArt kind={current.kind} color={current.color} className="h-full w-full" />
              </foreignObject>
            </g>
          )}
        </svg>
        <div className="pointer-events-none relative -mt-10 h-10 text-center" aria-live="polite">
          {feedback && (
            <span className="rounded-full bg-[#3d2b1f]/85 px-3 py-1 text-sm font-bold text-[#fdf6e9]">
              {feedback}
            </span>
          )}
        </div>

        {phase !== 'done' ? (
          <div className="mt-3">
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>
                {current ? `${current.label} · piece ${pieceIdx + 1} of ${config.pieces.length}` : ''}
              </span>
              <span aria-live="polite">Tower {height} cm · Score {liveScore}</span>
            </div>
            <p className="mt-0.5 text-[13px] text-[#6d5138]">
              Drag to aim, watch the wind, then drop. Odd objects balance oddly — mind their heavy side.
            </p>
            <button
              onClick={drop}
              disabled={phase !== 'aiming'}
              className="mt-2 w-full rounded-full bg-[#b5533c] py-3 text-base font-bold text-white shadow transition hover:bg-[#a04731] disabled:opacity-50"
            >
              Drop it
            </button>
          </div>
        ) : (
          <section className="mt-3 rounded-2xl bg-white p-4 shadow" aria-live="polite">
            <h2 className="text-lg font-black">
              {practice && !result ? 'Practice tower' : "Today's tower"}: {result?.bestScore ?? init.myScore ?? liveScore} cm
            </h2>
            <p className="mt-0.5 text-sm font-medium text-[#6d5138]">
              {tower.filter((p) => p.standing).length} of {config.pieces.length} pieces standing
              {tower.every((p) => p.standing) ? ' — a perfect stack, nothing tumbled!' : ''}
            </p>
            {(result?.percentile ?? init.myPercentile) !== null && (
              <p className="mt-1 text-sm font-medium text-[#6d5138]">
                Taller than {result?.percentile ?? init.myPercentile}% of {(result?.playersToday ?? init.playersToday)} builders today
                {(result?.streak ?? init.streak) > 0 ? ` · 🔥 ${result?.streak ?? init.streak}-day streak` : ''}
              </p>
            )}
            <p className="mt-1 text-sm text-[#6d5138]">New pieces land at midnight UTC. Tell the thread how tall you got.</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                className="rounded-full bg-[#b5533c] py-2.5 text-sm font-bold text-white"
                onClick={() =>
                  navigateTo(
                    `https://www.reddit.com/r/${context.subredditName}/comments/${init.postId}`
                  )
                }
              >
                Comment
              </button>
              <button
                className="rounded-full bg-[#e8d5b5] py-2.5 text-sm font-bold"
                onClick={async () => {
                  await navigator.clipboard.writeText(shareText());
                  showToast('Result copied — paste it anywhere');
                }}
              >
                Copy result
              </button>
              <button
                className="rounded-full bg-[#e8d5b5] py-2.5 text-sm font-bold"
                onClick={restartPractice}
              >
                Practice
              </button>
            </div>
          </section>
        )}
        {error && <p className="mt-2 text-center text-sm font-medium text-[#b5533c]">{error}</p>}
      </main>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
