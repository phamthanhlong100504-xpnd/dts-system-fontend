'use client';

import Link from 'next/link';
import { useAdminAccess } from '../../foundation/admin-access-provider';
import { canReadAdminPage } from '../../foundation/admin-access';
import { findAdminPage } from '../../foundation/admin-navigation';

export function AuthorizedAdminLink({href,children}:{href:string|null;children:React.ReactNode}) {
  const {access}=useAdminAccess();
  const page=href?.startsWith('/admin/')&&!href.includes('\\')&&!href.includes('..')?findAdminPage(href):null;
  return page&&canReadAdminPage(access,page.id)?<Link className="font-medium text-primary underline-offset-4 hover:underline" href={href!}>{children}</Link>:null;
}
