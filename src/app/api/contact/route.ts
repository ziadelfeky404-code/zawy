import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { clientFingerprint, isHumanSubmission, rateLimitAllowed } from '@/lib/form-security';
import { z } from 'zod';

const contactSchema = z.object({
  full_name: z.string().min(2, 'الاسم يجب أن يكون على الأقل حرفين'),
  email: z.string().email('البريد الإلكتروني غير صحيح'),
  inquiry_type: z.string().optional(),
  message: z.string().min(10, 'الرسالة يجب أن تكون على الأقل 10 أحرف'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!isHumanSubmission(body)) {
      return NextResponse.json({ error: 'تعذر إرسال الرسالة' }, { status: 400 });
    }

    if (!rateLimitAllowed(clientFingerprint(request), 'contact')) {
      return NextResponse.json({ error: 'محاولات كثيرة، يرجى المحاولة لاحقاً' }, { status: 429 });
    }

    const validation = contactSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    
    if (!supabase) {
      return NextResponse.json(
        { error: 'خطأ في الاتصال بالخادم' },
        { status: 500 }
      );
    }
    
    const { error } = await supabase
      .from('contact_messages')
      .insert({
        full_name: validation.data.full_name,
        email: validation.data.email,
        inquiry_type: validation.data.inquiry_type || null,
        message: validation.data.message,
      });

    if (error) {
      console.error('Error inserting contact message:', error);
      return NextResponse.json(
        { error: 'حدث خطأ في إرسال الرسالة، يرجى المحاولة مرة أخرى' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: 'تم إرسال رسالتك بنجاح، سنتواصل معك قريباً' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع' },
      { status: 500 }
    );
  }
}