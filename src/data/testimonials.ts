export interface KenyanTestimonial {
  id: string;
  fullName: string;
  hometown: string;
  role: string;
  employer: string;
  destination: string;
  timeline: string;
  highlightMetric: string;
  quote: string;
  featured?: boolean;
}

export const KENYAN_TESTIMONIALS: KenyanTestimonial[] = [
  {
    id: 'test-brian-kiprop',
    fullName: 'Brian Kiprop',
    hometown: 'Eldoret, Uasin Gishu',
    role: 'Hotel Housekeeper',
    employer: 'Fairmont Mountain Resorts',
    destination: 'Banff, Canada',
    timeline: 'Placed in 14 weeks',
    highlightMetric: 'KSh 4,500 Step 1 · Housing Included',
    quote:
      'I started with zero overseas contacts in Eldoret. Paying step by step in Kenyan Shillings made every stage clear—from unlocking the form to my LMIA work permit and Calgary arrival pickup.',
  },
  {
    id: 'test-faith-mwangi',
    fullName: 'Faith Wanjiku Mwangi',
    hometown: 'Nyeri County',
    role: 'Live-in Home Caregiver',
    employer: 'Peel Senior Care Network',
    destination: 'Mississauga, Canada',
    timeline: 'Placed in 11 weeks',
    highlightMetric: 'Verified ID & Birth Cert in 48 hrs',
    quote:
      'Every document check and embassy medical instruction was laid out in plain steps. My daughter and I tracked the entire visa stamp and flight PNR right from my phone.',
  },
  {
    id: 'test-kevin-otieno',
    fullName: 'Kevin Ochieng Otieno',
    hometown: 'Kisumu City',
    role: 'Industrial Electrician',
    employer: 'Bayern Werktechnik GmbH',
    destination: 'Munich, Germany',
    timeline: 'Placed in 16 weeks',
    highlightMetric: 'Employer Covered Flight',
    quote:
      'My NITA electrical certificate matched the Munich role right away. Instead of paying a lump sum upfront, I only paid each stage as my contract and Type D work visa moved forward.',
  },
  {
    id: 'test-mercy-korir',
    fullName: 'Mercy Chebet Korir',
    hometown: 'Kericho County',
    role: 'Food Packaging Supervisor',
    employer: 'Wellington Coldfoods Ltd',
    destination: 'Guelph, Canada',
    timeline: 'Placed in 13 weeks',
    highlightMetric: 'Passport Processed (KSh 12,500)',
    quote:
      'I did not have a passport when I signed in. DiasporaPath guided my KSh 12,500 eCitizen passport filing alongside my job dossier so my Step 2 documents were ready on time.',
    featured: true,
  },
];
