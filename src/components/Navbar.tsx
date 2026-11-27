'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/Logo';
import { Menu, X } from 'lucide-react';

const links = [
  { href: '/#about', label: 'عن الشركة' },
  { href: '/#products', label: 'حلولنا' },
  { href: '/#pilot', label: 'البرامج التجريبية' },
  { href: '/#vision', label: 'رؤيتنا' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center -mr-2" onClick={() => setOpen(false)}>
              <Logo />
            </Link>
            <div className="hidden lg:flex items-center gap-8">
              {links.map((link) => (
                <Link key={link.href} href={link.href} className="text-sm font-semibold hover:text-primary transition-colors">{link.label}</Link>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/#contact" className="hidden sm:block">
              <Button variant="default" className="rounded-full px-6 py-2 text-sm font-bold shadow-md hover:shadow-primary/20 transition-all">تواصل معنا</Button>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label={open ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t bg-background/95 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col gap-1">
            {links.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="px-2 py-3 text-sm font-semibold hover:text-primary transition-colors">
                {link.label}
              </Link>
            ))}
            <Link href="/#contact" onClick={() => setOpen(false)} className="px-2 py-3 text-sm font-semibold text-primary sm:hidden">
              تواصل معنا
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
