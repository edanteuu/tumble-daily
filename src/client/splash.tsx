import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import { getDailyConfig, utcDateString } from '../shared/daily';
import type { InitResponse } from '../shared/api';
import { PieceArt } from './components/PieceArt';

export const Splash = () => {
  const config = getDailyConfig(utcDateString(new Date()));
  const [init, setInit] = useState<InitResponse | null>(null);

  useEffect(() => {
    fetch('/api/init')
      .then((r) => r.json())
      .then((data: InitResponse) => setInit(data))
      .catch(() => undefined);
  }, []);

  const dateLabel = new Date(`${config.date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const played = init?.myScore !== null && init?.myScore !== undefined;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#f6ead8] px-5 py-6 text-center text-[#3d2b1f]">
      <div>
        <h1 className="text-3xl font-black tracking-tight">Tumble Daily</h1>
        <p className="mt-1 text-sm font-semibold text-[#8a6a4f]">{dateLabel}</p>
      </div>
      <p className="max-w-[320px] text-[15px] font-medium leading-snug">
        Five odd objects. One narrow platform. Stack them as tall as you can — everyone gets the same five today.
      </p>
      <div className="flex items-end gap-2" aria-label="today's pieces">
        {config.pieces.map((p) => (
          <div key={p.kind} className="flex flex-col items-center gap-1">
            <PieceArt kind={p.kind} color={p.color} className="h-9 w-14" />
            <span className="text-[10px] font-semibold text-[#8a6a4f]">{p.label}</span>
          </div>
        ))}
      </div>
      {played ? (
        <p className="rounded-full bg-white px-3 py-1 text-sm font-bold shadow-sm">
          Your tower: {init.myScore} cm
          {init.myPercentile !== null ? ` · taller than ${init.myPercentile}% today` : ''}
          {init.streak > 0 ? ` · 🔥 ${init.streak}` : ''}
        </p>
      ) : (
        init && (
          <p className="text-sm font-medium text-[#6d5138]">
            {init.playersToday} builders have stacked today
            {init.streak > 0 ? ` · your streak: 🔥 ${init.streak}` : ''}
          </p>
        )
      )}
      <button
        className="mt-1 rounded-full bg-[#b5533c] px-8 py-3 text-base font-bold text-white shadow transition hover:bg-[#a04731]"
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
      >
        {played ? 'See your tower' : "Play today's stack"}
      </button>
      <p className="text-xs font-medium text-[#a07c55]">New pieces every day at midnight UTC · one scored run a day</p>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
