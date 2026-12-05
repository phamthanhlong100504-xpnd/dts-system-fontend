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
import {renameSimulationContent, type SimulationNameTarget} from './read-api';

export function RenameSimulationDialog({actor, name, target}: {
  actor: string;
  name: string;
  target: SimulationNameTarget;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const entity = target.kind === 'scenario' ? 'tình huống' : 'chương';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const next = String(new FormData(event.currentTarget).get('name') ?? '').trim();
    if (!next) {
      setError('Nhập tên hiển thị.');
      return;
    }
    if (next === name) {
      setOpen(false);
      return;
    }
    setError('');
    setBusy(true);
    try {
      await renameSimulationContent(actor, target, next);
      await Promise.all(['scenarios', 'scenario', 'chapters'].map(resource =>
        queryClient.invalidateQueries({queryKey: ['admin', 'admin05', resource, actor]})));
      setOpen(false);
      toast.success('Đã lưu tên mới.');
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
      <Button type="button" size="sm" variant="outline" aria-label={`Sửa tên ${entity}: ${name}`}>
        <Pencil aria-hidden="true" /> Sửa tên
      </Button>
    </DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Sửa tên {entity}</DialogTitle>
        <DialogDescription>Tên mới sẽ hiển thị cho quản trị viên và học viên.</DialogDescription>
      </DialogHeader>
      <form onSubmit={event => void submit(event)} className="grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium">
          Tên {entity}
          <Input name="name" defaultValue={name} maxLength={200} required disabled={busy} aria-invalid={Boolean(error)} />
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Hủy</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu tên'}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
