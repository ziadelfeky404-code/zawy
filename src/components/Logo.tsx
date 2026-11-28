'use client';

import Image from 'next/image';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';
import logoSvg from '@/app/logo.svg';

interface LogoProps {
  className?: string;
}

export function Logo({ className }: LogoProps) {
  const { t } = useI18n();

  return (
    <div
      role="img"
      aria-label={t('a11y.logo')}
      className={cn('relative flex items-center justify-center', className)}
    >
      <div className="w-28 h-16 md:w-36 md:h-20 lg:w-44 lg:h-24 transition-transform hover:scale-105 duration-300">
        <Image
          src={logoSvg.src}
          alt=""
          width={176}
          height={96}
          unoptimized
          className="w-full h-full object-contain"
        />
      </div>
    </div>
  );
}
