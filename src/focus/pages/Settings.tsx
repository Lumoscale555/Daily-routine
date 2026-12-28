import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getSound, playSound, setSound, SOUNDS, type Sound } from '@/lib/sound';

export default function Settings() {
  const [sound, setChosen] = useState(getSound);
  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto p-4 md:p-8 space-y-8 animate-fade-in">
        <h1 className="text-3xl font-bold tracking-tight w-fit bg-clip-text text-transparent bg-gradient-to-r from-slate-500 to-blue-600">Settings</h1>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Volume2 className="w-5 h-5 text-sky-500" />Alarm sound</CardTitle>
            <CardDescription>Rings when your timer ends. Click one to hear it. Saved on this device.</CardDescription>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-3 gap-3">
            {(Object.keys(SOUNDS) as Sound[]).map((s) => (
              <Button key={s} variant={s === sound ? 'default' : 'outline'} aria-pressed={s === sound} className="h-12" onClick={() => { setSound(s); setChosen(s); playSound(s); }}>{SOUNDS[s]}</Button>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
