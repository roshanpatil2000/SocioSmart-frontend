'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

/**
 * Aceternity-inspired subtle animated background beams for hero & auth screens.
 */
export function BackgroundBeams({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden',
        className,
      )}
    >
      <motion.div
        initial={{ opacity: 0.25, x: '-15%', y: '-10%' }}
        animate={{ opacity: [0.2, 0.38, 0.2], x: ['-15%', '5%', '-15%'], y: ['-10%', '8%', '-10%'] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute left-1/4 top-0 h-[420px] w-[420px] rounded-full bg-[#0f766e]/20 blur-[110px]"
      />
      <motion.div
        initial={{ opacity: 0.18, x: '10%', y: '10%' }}
        animate={{ opacity: [0.15, 0.32, 0.15], x: ['10%', '-8%', '10%'], y: ['10%', '-6%', '10%'] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-0 right-1/4 h-[380px] w-[380px] rounded-full bg-[#0d9488]/15 blur-[100px]"
      />
    </div>
  );
}
