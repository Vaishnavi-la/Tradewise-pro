import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ShieldAlert, TrendingUp } from 'lucide-react';
import { Tooltip } from '../components/Common/Tooltip';
import { StatusBadge } from '../components/Common/StatusBadge';
import { GLOSSARY } from '../utils/navigation';
import { useAuth } from '../hooks/AuthContext';
import { fetchLearningProgress, saveLearningProgress } from '../services/api';

const LESSONS = [
  {
    id: 'ohlcv',
    title: '1. Reading Candlestick Anatomy (OHLCV)',
    term: 'OHLCV',
    summary:
      'Understand how candle bodies, upper/lower wicks, and ranges summarize buying and selling pressure across timeframes.',
  },
  {
    id: 'ma-alignment',
    title: '2. Moving Averages: EMA vs. SMA',
    term: 'EMA',
    summary:
      'Learn why EMA reacts faster to recent price shifts, why moving average alignment is an observation (not a guaranteed signal), and how SMA seeding works.',
  },
  {
    id: 'sr-zones',
    title: '3. Support & Resistance as Zones (Not Exact Lines)',
    term: 'ATR',
    summary:
      'Why swing highs/lows form price zones, why pivot points lag until candle close, and how volatility affects false breakouts.',
  },
  {
    id: 'risk-math',
    title: '4. Position Sizing, Risk/Reward & Slippage Reality',
    term: 'Risk/Reward',
    summary:
      'How break-even win rates interact with R/R ratios, why overnight gaps can jump past stop-losses, and why no fixed risk % suits every learner.',
  },
];

export function LearningCentrePage() {
  const { user } = useAuth();
  const [completed, setCompleted] = useState([]);

  useEffect(() => {
    if (!user) return;
    fetchLearningProgress()
      .then((res) => setCompleted(res.data?.completedLessons || []))
      .catch(() => null);
  }, [user]);

  const toggleLesson = async (lessonId) => {
    const isDone = completed.includes(lessonId);
    const next = isDone ? completed.filter((id) => id !== lessonId) : [...completed, lessonId];
    setCompleted(next);

    if (user) {
      saveLearningProgress({ lessonId, completed: !isDone }).catch(() => null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Learning Centre</h1>
          <p className="page-subtitle">
            Beginner and intermediate swing-trading concepts with neutral, evidence-based
            explanations. {user ? 'Progress syncs to MongoDB.' : 'Sign in to sync progress across sessions.'}
          </p>
        </div>
        <StatusBadge
          status={completed.length === LESSONS.length ? 'UP' : 'HISTORICAL'}
          label={`${completed.length} / ${LESSONS.length} Completed`}
        />
      </div>

      <div className="grid-2">
        {LESSONS.map((lesson) => {
          const done = completed.includes(lesson.id);
          return (
            <div key={lesson.id} className="card">
              <div className="card-header">
                <h2 className="card-title">
                  <BookOpen size={16} color="var(--accent-primary)" />
                  {lesson.title}
                </h2>
                <Tooltip text={GLOSSARY[lesson.term]} label={`Explain ${lesson.term}`} />
              </div>
              <p className="metric-meta" style={{ lineHeight: 1.6, marginBottom: 14 }}>
                {lesson.summary}
              </p>
              <button
                type="button"
                className={done ? 'btn-primary' : 'icon-btn'}
                onClick={() => toggleLesson(lesson.id)}
              >
                <CheckCircle2 size={14} />
                {done ? 'Completed' : 'Mark Complete'}
              </button>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <ShieldAlert size={16} color="var(--warning)" />
            Core Risk Principles
          </h2>
          <TrendingUp size={16} color="var(--bullish)" />
        </div>
        <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.7 }}>
          <li>Technical indicators describe historical price and volume; they never guarantee future price movement.</li>
          <li>Stop-loss orders can execute at worse prices during opening gaps or low-liquidity moves.</li>
          <li>A high reward-to-risk ratio does not automatically produce positive expectancy without realistic win-rate assumptions and transaction costs.</li>
        </ul>
      </div>
    </div>
  );
}
