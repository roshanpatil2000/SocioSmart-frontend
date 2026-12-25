import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Sign In | SocioSmart',
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
