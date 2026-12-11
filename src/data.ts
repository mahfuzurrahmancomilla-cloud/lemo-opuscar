/**
 * Buildings of the illustrative master plan. Slugs match the Sabeel Foundation
 * website (lib/content/complex.ts), so the exported GLB can be registered as a
 * "3D model version" in the site's admin and every building stays clickable.
 */
export type Info = {
  slug: string;
  zone: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  name: string;
  nameBn: string;
  text: string;
  pos: [number, number];
  height: number;
};

export const ZONES: Record<Info['zone'], { name: string; color: string }> = {
  A: { name: 'Worship', color: '#0f5f48' },
  B: { name: 'Education', color: '#22916f' },
  C: { name: 'Research & Knowledge', color: '#bf9545' },
  D: { name: 'Community Development', color: '#17775b' },
  E: { name: 'Humanitarian Services', color: '#9c7832' },
  F: { name: 'Outdoor & Supporting', color: '#b39b70' },
};

export const BUILDINGS: Info[] = [
  { slug: 'central-mosque', zone: 'A', name: 'Central Mosque & Prayer Hall', nameBn: 'কেন্দ্রীয় মসজিদ ও নামাজের হল', text: 'A light-filled prayer hall beneath a pearl-white dome, entered through a grand iwan and flanked by two lattice minarets.', pos: [0, -18], height: 30 },
  { slug: 'courtyard', zone: 'A', name: 'Courtyard (Sahn) & Ablution Pavilions', nameBn: 'আঙিনা (সাহন) ও অজুখানা', text: 'A marble sahn framed by domed arcades, with a long reflecting pool, fountains and two domed ablution kiosks.', pos: [0, 10], height: 8 },
  { slug: 'quran-hadith-academy', zone: 'B', name: 'Quran & Hadith Academy', nameBn: 'কুরআন ও হাদিস একাডেমি', text: 'An L-shaped teaching building around a quiet garden court, with an arcaded ground floor and screened classrooms above.', pos: [-44, -18], height: 16 },
  { slug: 'childrens-maktab', zone: 'B', name: 'Children’s Maktab & Learning Centre', nameBn: 'শিশুদের মক্তব ও শিক্ষাকেন্দ্র', text: 'A safe, joyful two-storey learning house with its own play garden.', pos: [-44, 14], height: 11 },
  { slug: 'library-research-centre', zone: 'C', name: 'Library & Research Centre', nameBn: 'গ্রন্থাগার ও গবেষণা কেন্দ্র', text: 'A circular reading hall wrapped in a geometric screen and crowned by a glazed lantern dome.', pos: [44, -18], height: 22 },
  { slug: 'seminar-centre', zone: 'C', name: 'Conference & Seminar Centre', nameBn: 'সম্মেলন ও সেমিনার কেন্দ্র', text: 'An auditorium and seminar rooms behind a tall glazed pointed-arch front.', pos: [44, 14], height: 13 },
  { slug: 'leadership-centre', zone: 'D', name: 'Character & Leadership Development Centre', nameBn: 'চরিত্র ও নেতৃত্ব উন্নয়ন কেন্দ্র', text: 'Mentoring rooms and training studios for youth leadership, with roof gardens.', pos: [-50, 44], height: 11 },
  { slug: 'community-centre', zone: 'D', name: 'Community Centre & Multipurpose Hall', nameBn: 'কমিউনিটি সেন্টার ও বহুমুখী হল', text: 'A welcoming hall for family programmes and gatherings, opening onto a shaded pergola.', pos: [-24, 46], height: 11 },
  { slug: 'humanitarian-centre', zone: 'E', name: 'Humanitarian Services Centre', nameBn: 'মানবিক সেবা কেন্দ্র', text: 'Dignified, private spaces for family support, orphan care and Zakat services.', pos: [24, 46], height: 11 },
  { slug: 'welfare-hub', zone: 'E', name: 'Community Welfare & Distribution Hub', nameBn: 'কল্যাণ ও বিতরণ কেন্দ্র', text: 'Organised, respectful distribution of food packs and relief under a broad canopy.', pos: [50, 44], height: 9 },
  { slug: 'visitor-centre', zone: 'F', name: 'Gateway, Administration & Visitor Centre', nameBn: 'প্রবেশদ্বার ও দর্শনার্থী কেন্দ্র', text: 'A ceremonial gate iwan on the main axis, with reception and offices in its arcaded wings.', pos: [0, 32], height: 16 },
  { slug: 'gardens', zone: 'F', name: 'Gardens (Chahar Bagh)', nameBn: 'বাগান (চাহার বাগ)', text: 'A four-part garden divided by water channels, with a central fountain, palms and cypress.', pos: [0, -48], height: 6 },
  { slug: 'entrance-plaza', zone: 'F', name: 'Entrance Plaza', nameBn: 'প্রবেশ চত্বর', text: 'A pedestrian-first arrival plaza with an eight-pointed star medallion and a palm avenue.', pos: [0, 54], height: 5 },
];
