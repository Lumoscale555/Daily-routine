import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './index.css';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from '@/components/theme-provider';
import { TimeUpModal } from '@/components/TimeUpModal';
import { TimerProvider } from '@/lib/timer';
import { loadData, useData } from '@/lib/data';
import Dashboard from '@/pages/Dashboard';
import MonthlyGoals from '@/pages/MonthlyGoals';
import Reports from '@/pages/Reports';
import Settings from '@/pages/Settings';
import WeeklyGoals from '@/pages/WeeklyGoals';

function Pages() {
  const { docs, error } = useData();
  useEffect(() => void loadData(), []);
  if (!docs)
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 p-6 text-muted-foreground">
        {error ? <><p>{error}</p><Button variant="outline" onClick={loadData}>Try again</Button></> : <p>Loading...</p>}
      </div>
    );
  return (
    <TimerProvider>
    <TimeUpModal />
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/weekly" element={<WeeklyGoals />} />
      <Route path="/monthly" element={<MonthlyGoals />} />
      <Route path="/reports" element={<Reports />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </TimerProvider>
  );
}

export default function FocusApp() {
  // On the laptop nothing else checks the 11 PM habit reminder. Online, Vercel does it.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const t = setInterval(() => fetch('/api/remind', { method: 'POST' }).catch(() => {}), 60000);
    return () => clearInterval(t);
  }, []);
  return (
    <ThemeProvider defaultTheme="light" storageKey="daily-focus-theme">
      <BrowserRouter basename="/focus"><Pages /></BrowserRouter>
      <Toaster />
    </ThemeProvider>
  );
}
