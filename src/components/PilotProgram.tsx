'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Loader2, Rocket } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';
import {
  FormStatus,
  HoneypotField,
  TextField,
  TextareaField,
} from '@/components/forms/form-controls';
import { usePublicForm } from '@/components/forms/use-public-form';

interface PilotProgramData {
  title: string | null;
  subtitle: string | null;
  description: string | null;
  cta_text: string | null;
  cta_link: string | null;
}

type PilotValues = {
  organization_name: string;
  contact_person: string;
  email: string;
  phone: string;
  description: string;
};

const EMPTY_PILOT: PilotValues = {
  organization_name: '',
  contact_person: '',
  email: '',
  phone: '',
  description: '',
};

export function PilotProgram({ data }: { data?: PilotProgramData | null }) {
  const { t, locale, dir } = useI18n();
  const content = getDefaultContent(locale).pilot;
  const [showForm, setShowForm] = useState(false);
  const form = usePublicForm<PilotValues>({
    endpoint: '/api/pilot',
    initialValues: EMPTY_PILOT,
  });

  const title = data?.title || content.title;
  const subtitle = data?.subtitle || content.subtitle;
  const description = data?.description || content.description;
  const ctaText = data?.cta_text || content.cta;
  const inquiryLink =
    data?.cta_link && /^(#|\/|https?:\/\/)/.test(data.cta_link)
      ? data.cta_link
      : '#contact';
  const BackArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const inputClass = 'bg-white/20 border-white/30 text-white placeholder:text-white/60';

  if (showForm) {
    return (
      <section id="pilot" className="scroll-mt-24 py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto">
            <div className="bg-primary/90 text-primary-foreground rounded-[2.5rem] p-8 md:p-16 relative overflow-hidden">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="absolute top-4 start-4 inline-flex items-center gap-1 text-white/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label={t('form.pilot.backLabel')}
              >
                <BackArrow className="w-4 h-4" aria-hidden="true" />
                {t('form.pilot.back')}
              </button>

              <div className="relative z-10">
                <h2 className="text-3xl md:text-4xl font-bold font-headline mb-6 pt-8">
                  {t('form.pilot.formTitle')}
                </h2>

                {form.phase === 'success' ? (
                  <div className="text-center py-8" role="status">
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg
                        className="w-8 h-8 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                    <p className="text-lg opacity-90">{form.message}</p>
                  </div>
                ) : (
                  <form onSubmit={form.submit} className="space-y-4" noValidate>
                    <HoneypotField
                      id="pilot-website"
                      label={t('form.honeypotLabel')}
                      value={form.honeypot}
                      onChange={form.setHoneypot}
                    />

                    <FormStatus
                      phase={form.phase}
                      message={form.message}
                      className="text-red-100"
                    />

                    <TextField
                      id="pilot-organization"
                      label={t('form.organization')}
                      error={form.fieldErrors.organization_name}
                      placeholder={t('form.organizationPlaceholder')}
                      autoComplete="organization"
                      required
                      value={form.values.organization_name}
                      onChange={(event) =>
                        form.setValue('organization_name', event.target.value)
                      }
                      inputClassName={inputClass}
                    />
                    <TextField
                      id="pilot-contact"
                      label={t('form.pilot.contactLabel')}
                      error={form.fieldErrors.contact_person}
                      placeholder={t('form.contactPersonPlaceholder')}
                      autoComplete="name"
                      required
                      value={form.values.contact_person}
                      onChange={(event) =>
                        form.setValue('contact_person', event.target.value)
                      }
                      inputClassName={inputClass}
                    />
                    <div className="grid sm:grid-cols-2 gap-4">
                      <TextField
                        id="pilot-email"
                        label={t('form.email')}
                        error={form.fieldErrors.email}
                        type="email"
                        inputMode="email"
                        dir="ltr" lang="en"
                        placeholder={t('form.emailPlaceholder')}
                        autoComplete="email"
                        required
                        value={form.values.email}
                        onChange={(event) => form.setValue('email', event.target.value)}
                        inputClassName={inputClass}
                      />
                      <TextField
                        id="pilot-phone"
                        label={t('form.phone')}
                        error={form.fieldErrors.phone}
                        type="tel"
                        inputMode="tel"
                        dir="ltr" lang="en"
                        placeholder={t('form.phonePlaceholder')}
                        autoComplete="tel"
                        value={form.values.phone}
                        onChange={(event) => form.setValue('phone', event.target.value)}
                        inputClassName={inputClass}
                      />
                    </div>
                    <TextareaField
                      id="pilot-description"
                      label={t('form.pilot.descriptionLabel')}
                      error={form.fieldErrors.description}
                      placeholder={t('form.pilot.descriptionPlaceholder')}
                      value={form.values.description}
                      onChange={(event) => form.setValue('description', event.target.value)}
                      textareaClassName={inputClass}
                    />
                    <Button
                      type="submit"
                      size="lg"
                      variant="secondary"
                      className="rounded-full px-8 py-6 text-lg font-bold"
                      disabled={form.phase === 'submitting'}
                    >
                      {form.phase === 'submitting' ? (
                        <Loader2 className="w-5 h-5 animate-spin me-2" aria-hidden="true" />
                      ) : null}
                      {form.phase === 'submitting' ? t('form.submitting') : t('form.pilot.send')}
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="pilot" className="scroll-mt-24 py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-primary/90 text-primary-foreground rounded-[2.5rem] p-8 md:p-16 relative overflow-hidden">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-white/20 px-4 py-1.5 rounded-full text-sm font-semibold mb-6">
              <Rocket className="w-4 h-4" aria-hidden="true" />
              <span>{title}</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-bold font-headline mb-6">{subtitle}</h2>
            <p className="text-lg opacity-90 mb-10 leading-relaxed">{description}</p>
            <div className="flex flex-wrap gap-4">
              <Button
                type="button"
                size="lg"
                variant="secondary"
                className="rounded-full px-8 py-6 text-lg font-bold"
                onClick={() => setShowForm(true)}
              >
                {ctaText}
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-full px-8 py-6 text-lg font-bold border-white text-white hover:bg-white/10"
              >
                <a href={inquiryLink}>{t('form.pilot.inquiry')}</a>
              </Button>
            </div>
          </div>
          <div className="absolute -top-24 -end-24 w-96 h-96 bg-white/10 rounded-full blur-3xl" aria-hidden="true" />
          <div className="absolute -bottom-24 -start-24 w-64 h-64 bg-secondary/30 rounded-full blur-3xl" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
