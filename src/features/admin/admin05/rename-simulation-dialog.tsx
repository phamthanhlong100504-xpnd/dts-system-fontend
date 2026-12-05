'use client';

import {useState, type FormEvent} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {Pencil} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {adminFailure} from '../foundation/admin-errors';
import {editSimulationScenario} from './read-api';
import type {Scenario} from './read-contract';

export function EditSimulationDialog({actor, scenario}: {actor: string; scenario: Scenario}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get('scenarioName') ?? '').trim();
    const chapter = String(fields.get('chapterName') ?? '').trim();
    if (!name || !chapter) {
      setError('Nhập tên tình huống và tên chương.');
      return;
    }
    const scenarioName = name === scenario.title ? undefined : name;
    const chapterName = chapter === scenario.chapterName ? undefined : chapter;
    if (!scenarioName && !chapterName) {
      setOpen(false);
      return;
    }
    setError('');
    setBusy(true);
    try {
      await editSimulationScenario(actor, scenario.scenarioId, {bankVersion: scenario.bankVersion, scenarioName, chapterName});
      await Promise.all(['scenarios', 'scenario', 'chapters', 'picker'].map(resource =>
        queryClient.invalidateQueries({queryKey: ['admin', 'admin05', resource, actor]})));
      setOpen(false);
      toast.success('Đã lưu thay đổi.');
    } catch (cause) {
      setError(adminFailure(cause, 'Không thể lưu tên. Vui lòng thử lại.').message);
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open={open} onOpenChange={next => {
    if (busy) return;
    setError('');
    setOpen(next);
  }}>
    <DialogTrigger asChild>
      <Button type="button" size="sm" variant="outline" aria-label={`Chỉnh sửa tình huống ${scenario.title}`}>
        <Pencil aria-hidden="true" /> Chỉnh sửa
      </Button>
    </DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Chỉnh sửa tình huống</DialogTitle>
        <DialogDescription>Đổi tên chương sẽ cập nhật tên ở mọi tình huống trong chương này.</DialogDescription>
      </DialogHeader>
      <form onSubmit={event => void submit(event)} className="grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium">
          Tên tình huống
          <Input name="scenarioName" defaultValue={scenario.title} maxLength={200} required disabled={busy} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Tên chương
          <Input name="chapterName" defaultValue={scenario.chapterName} maxLength={200} required disabled={busy} />
        </label>
        <p className="text-sm text-muted-foreground">Thời lượng video {(scenario.durationMs / 1000).toLocaleString('vi-VN')} giây</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Hủy</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
