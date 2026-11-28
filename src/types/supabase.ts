/**
 * @deprecated Compatibility layer for existing CMS components. The typed
 * contract lives in ./database.ts. New code should import `Database`, `Tables`
 * or domain types from their feature modules instead of these aliases.
 */
import type { Database, Tables } from './database';

export type { Database, Tables } from './database';

export type ProductStatus = Database['public']['Enums']['product_status'];
export type MessageStatus = Database['public']['Enums']['message_status'];
export type PilotStatus = Database['public']['Enums']['pilot_status'];

export type SiteSettings = Tables<'site_settings'>;
export type HomepageSection = Tables<'homepage_sections'>;
export type Product = Omit<Tables<'products'>, 'details'> & {
  details: string[] | null;
};
export type VisionMission = Tables<'vision_mission'>;
export type WhyUsItem = Tables<'why_us_items'>;
export type WhoWeServeItem = Tables<'who_we_serve'>;
export type PilotProgram = Tables<'pilot_program'>;
export type ContactInfo = Tables<'contact_info'>;
export type ContactMessage = Tables<'contact_messages'>;
export type PilotRequest = Tables<'pilot_requests'>;
export type AdminProfile = Tables<'admin_profiles'>;
