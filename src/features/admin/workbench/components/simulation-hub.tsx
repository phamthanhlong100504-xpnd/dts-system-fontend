'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ResourceWorkspace } from './resource-workspace';
export function SimulationHub() {
 return <div className="space-y-6"><ResourceWorkspace kind="scenarios" baseHref="/admin/simulations/scenarios"/><div className="dts-admin-actions"><Button asChild variant="outline"><Link href="/admin/simulation-guide">Hướng dẫn mô phỏng</Link></Button><Button asChild variant="outline"><Link href="/admin/content-releases">Phát hành & Đồng bộ</Link></Button></div></div>;
}
