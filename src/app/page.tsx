import type { Json } from '@/types/database';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { About } from '@/components/About';
import { Products } from '@/components/Products';
import { WhyUs } from '@/components/WhyUs';
import { WhoWeServe } from '@/components/WhoWeServe';
import { Vision } from '@/components/Vision';
import { PilotProgram } from '@/components/PilotProgram';
import { ContactForm } from '@/components/ContactForm';
import { Footer } from '@/components/Footer';
import {
  getAllProducts,
  getContactInfo,
  getHomepageSection,
  getPilotProgram,
  getVisionMission,
  getWhyUsItems,
  getWhoWeServe,
} from '@/lib/website-data';

export const revalidate = 60;

function textFromContent(content: Json | null, key: string): string | undefined {
  if (!content || typeof content !== 'object' || Array.isArray(content)) return undefined;
  const value = content[key];
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export default async function Home() {
  const [hero, about, products, vision, whyUs, whoWeServe, pilot, contactInfo] = await Promise.all([
    getHomepageSection('hero'),
    getHomepageSection('about'),
    getAllProducts(),
    getVisionMission(),
    getWhyUsItems(),
    getWhoWeServe(),
    getPilotProgram(),
    getContactInfo(),
  ]);

  const email = contactInfo.find((item) => item.type === 'email')?.value;
  const phone = contactInfo.find((item) => item.type === 'phone')?.value;

  return (
    <main id="main-content" className="min-h-screen">
      <Navbar />
      <Hero
        title={hero?.title ?? undefined}
        subtitle={hero?.subtitle ?? undefined}
        ctaPrimary={textFromContent(hero?.content ?? null, 'cta_primary')}
        ctaSecondary={textFromContent(hero?.content ?? null, 'cta_secondary')}
      />
      <About
        title={about?.subtitle ?? undefined}
        heading={about?.title ?? undefined}
        description={textFromContent(about?.content ?? null, 'description')}
      />
      <Products products={products} />
      <WhyUs items={whyUs} />
      <WhoWeServe items={whoWeServe} />
      <Vision items={vision} />
      <PilotProgram data={pilot} />
      <ContactForm contactInfo={contactInfo} />
      <Footer email={email} phone={phone} />
    </main>
  );
}
