import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { clientFingerprint, isHumanSubmission, rateLimitAllowed } from '@/lib/form-security';
import { z } from 'zod';

const pilotSchema = z.object({
  organization_name: z.string().min(2, 'اسم المؤسسة مطلوب'),
  contact_person: z.string().min(2, 'اسم جهة الاتصال مطلوب'),
  email: z.string().email('البريد الإلكتروني غير صحيح'),
  phone: z.string().optional(),
  description: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!isHumanSubmission(body)) {
      return NextResponse.json({ error: 'تعذر إرسال الطلب' }, { status: 400 });
    }

    if (!rateLimitAllowed(clientFingerprint(request), 'pilot')) {
      return NextResponse.json({ error: 'محاولات كثيرة، يرجى المحاولة لاحقاً' }, { status: 429 });
    }

    const validation = pilotSchema.safeParse(body);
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
      .from('pilot_requests')
      .insert({
        organization_name: validation.data.organization_name,
        contact_person: validation.data.contact_person,
        email: validation.data.email,
        phone: validation.data.phone || null,
        description: validation.data.description || null,
      });

    if (error) {
      console.error('Error inserting pilot request:', error);
      return NextResponse.json(
        { error: 'حدث خطأ في إرسال الطلب، يرجى المحاولة مرة أخرى' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: 'تم إرسال طلبك بنجاح، سنتواصل معك قريباً' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Pilot request form error:', error);
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع' },
      { status: 500 }
    );
  }
}