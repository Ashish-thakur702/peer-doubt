'use client';
import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/client-fetch';

function ProgressRing({ progress, target }) {
  const radius = 23;
  const circumference = 2 * Math.PI * radius;
  const fraction = Math.min(1, progress / Math.max(1, target));
  return <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" role="img" aria-label={`${progress} of ${target} entries revised`}>
    <circle cx="28" cy="28" r={radius} fill="none" stroke="currentColor" strokeWidth="5" className="text-rule" />
    <circle cx="28" cy="28" r={radius} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - fraction)} className="text-pencil transition-[stroke-dashoffset]" />
  </svg>;
}

export default function StudyGoalsCard() {
  const [goals, setGoals] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetchWithTimeout('/api/gamification/goals')
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.msg || 'Could not load study goals.'); if (active) setGoals(data.goals || []); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load study goals.'); });
    return () => { active = false; };
  }, []);
  return <section className="card mt-6 p-5 sm:p-6" aria-labelledby="study-goals-heading">
    <p className="text-xs font-bold uppercase tracking-[0.14em] text-pencil">Study goals</p>
    <h2 id="study-goals-heading" className="mt-1 text-xl font-bold">Revision progress</h2>
    {error && <p role="alert" className="mt-3 text-sm text-margin">{error}</p>}
    {!goals && !error && <div className="mt-4 h-16 animate-pulse rounded bg-paper" aria-label="Loading study goals" />}
    {goals?.length === 0 && <p className="mt-3 text-sm text-graphite">No study goal set yet.</p>}
    {goals?.length > 0 && <ul className="mt-4 space-y-3">{goals.map((goal, index) => <li key={`${goal.course}-${goal.unitNumber || 'course'}-${index}`} className="flex items-center gap-4 rounded-lg bg-paper p-3"><div className="relative shrink-0"><ProgressRing progress={goal.progress || 0} target={goal.target} /><span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">{Math.round(Math.min(100, (goal.progress || 0) / goal.target * 100))}%</span></div><div><h3 className="text-sm font-bold">{goal.label || `Revise ${goal.target} entries before exams`}</h3><p className="mt-1 text-xs text-graphite">{goal.course}{goal.unitNumber ? ` · Unit ${goal.unitNumber}` : ''} · {goal.progress || 0} of {goal.target} entries</p></div></li>)}</ul>}
  </section>;
}
