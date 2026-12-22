// ===== THE ONE FILE YOU EDIT FOR LINKS, PRICES AND SITE DETAILS =====

export const SITE = {
  name: 'BioStackCompare',
  url: 'https://biostackcompare.com',
  email: 'hello@biostackcompare.com',
  description:
    'Compare NAD+ precursors, Urolithin A, spermidine and senolytics by true cost per gram and published lab certificates.',
};

// Paste your Gumroad product link between the quotes, e.g. 'https://yourname.gumroad.com/l/tracker'
// While a link is empty, the button says "Coming soon".
export const DIGITAL_PRODUCTS = {
  tracker: {
    name: 'Longevity Cost & Biomarker Tracker',
    price: 24,
    format: 'Excel / Google Sheets',
    buyUrl: 'https://taranormanstores.gumroad.com/l/longevity',
    blurb: 'Work out the true cost per gram of every supplement you take and log your blood markers over time.',
   features: ['Cost per gram, day, month and year for 40 products', 'COA Vault with automatic 8-check grading', 'Biomarker log, trends and charts for 24 markers', 'Price compare and switch-and-save', 'Change log matched to your blood tests', 'Excel and Google Sheets, with a filled-in example'],
  },
  coaGuide: {
    name: 'COA Lab-Testing Buying Guide',
    price: 19,
    format: 'PDF',
    buyUrl: '',
    blurb: 'Learn to read a Certificate of Analysis and spot the red flags before you buy.',
    features: ['Line-by-line COA walkthrough', 'Red-flag checklist', 'Email template to request a COA'],
  },
};

// Paste your approved affiliate links here. The name on the left is the "affiliateKey" used in articles.
export const AFFILIATE_LINKS: Record<string, string> = {
  'renue-by-science': '',
  timeline: '',
  prohealth: '',
  donotage: '',
  qualia: '',
};
