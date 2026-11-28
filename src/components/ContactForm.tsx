'use client';

import { Button } from '@/components/ui/button';
import { Loader2, Mail, Phone, MapPin } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';
import {
  FormStatus,
  HoneypotField,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/forms/form-controls';
import { usePublicForm } from '@/components/forms/use-public-form';

interface ContactInfo {
  type: string;
  value: string;
  label: string | null;
}

type ContactValues = {
  full_name: string;
  email: string;
  inquiry_type: string;
  message: string;
};

const EMPTY_CONTACT: ContactValues = {
  full_name: '',
  email: '',
  inquiry_type: 'request',
  message: '',
};

export function ContactForm({ contactInfo = [] }: { contactInfo?: ContactInfo[] }) {
  const { t, locale } = useI18n();
  const content = getDefaultContent(locale);
  const form = usePublicForm<ContactValues>({
    endpoint: '/api/contact',
    initialValues: EMPTY_CONTACT,
  });

  const getContactValue = (type: string) =>
    contactInfo.find((item) => item.type === type)?.value ?? '';

  const email = getContactValue('email');
  const phone = getContactValue('phone');
  const address = getContactValue('address');

  return (
    <section id="contact" className="scroll-mt-24 py-24 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-20">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold font-headline mb-6">
              {t('form.contact.title')}
            </h2>
            <p className="text-lg text-muted-foreground mb-12 leading-relaxed">
              {content.contact.intro}
            </p>

            <div className="space-y-8">
              {email && (
                <div className="flex gap-6">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <Mail className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="font-bold mb-1">{t('form.email')}</h4>
                    <p className="text-muted-foreground" dir="ltr" lang="en">
                      {email}
                    </p>
                  </div>
                </div>
              )}

              {phone && (
                <div className="flex gap-6">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <Phone className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="font-bold mb-1">{t('form.phone')}</h4>
                    <p className="text-muted-foreground" dir="ltr" lang="en">
                      {phone}
                    </p>
                  </div>
                </div>
              )}

              {address && (
                <div className="flex gap-6">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <MapPin className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="font-bold mb-1">{t('form.location')}</h4>
                    <p className="text-muted-foreground">{address}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-8 md:p-10 rounded-3xl shadow-xl border">
            {form.phase === 'success' ? (
              <div className="text-center py-8" role="status">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-8 h-8 text-green-600"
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
                <h3 className="text-xl font-bold mb-2">{t('form.contact.sent')}</h3>
                <p className="text-muted-foreground">{form.message}</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-6 rounded-xl"
                  onClick={form.reset}
                >
                  {t('form.contact.another')}
                </Button>
              </div>
            ) : (
              <form onSubmit={form.submit} className="space-y-6" noValidate>
                <HoneypotField
                  id="contact-website"
                  label={t('form.honeypotLabel')}
                  value={form.honeypot}
                  onChange={form.setHoneypot}
                />

                <FormStatus phase={form.phase} message={form.message} />

                <div className="grid sm:grid-cols-2 gap-6">
                  <TextField
                    id="contact-name"
                    label={t('form.name')}
                    error={form.fieldErrors.full_name}
                    placeholder={t('form.contact.namePlaceholder')}
                    autoComplete="name"
                    required
                    value={form.values.full_name}
                    onChange={(event) => form.setValue('full_name', event.target.value)}
                    inputClassName="rounded-xl border-border/60 bg-background/50"
                  />
                  <TextField
                    id="contact-email"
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
                    inputClassName="rounded-xl border-border/60 bg-background/50"
                  />
                </div>

                <SelectField
                  id="contact-inquiry"
                  label={t('form.inquiryType')}
                  error={form.fieldErrors.inquiry_type}
                  value={form.values.inquiry_type}
                  onChange={(event) => form.setValue('inquiry_type', event.target.value)}
                  options={[
                    { value: 'request', label: t('form.inquiry.request') },
                    { value: 'investment', label: t('form.inquiry.investment') },
                    { value: 'product', label: t('form.inquiry.product') },
                    { value: 'other', label: t('form.inquiry.other') },
                  ]}
                />

                <TextareaField
                  id="contact-message"
                  label={t('form.message')}
                  error={form.fieldErrors.message}
                  placeholder={t('form.contact.messagePlaceholder')}
                  required
                  value={form.values.message}
                  onChange={(event) => form.setValue('message', event.target.value)}
                  textareaClassName="min-h-[150px] rounded-xl border-border/60 bg-background/50"
                />

                <Button
                  type="submit"
                  className="w-full rounded-xl py-6 text-lg font-bold"
                  disabled={form.phase === 'submitting'}
                >
                  {form.phase === 'submitting' ? (
                    <Loader2 className="w-5 h-5 animate-spin me-2" aria-hidden="true" />
                  ) : null}
                  {form.phase === 'submitting' ? t('form.submitting') : t('form.contact.send')}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
