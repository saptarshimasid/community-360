export type SupportedLocale = "en" | "hi" | "bn";

export interface Dictionary {
  appName: string;
  tagline: string;
  nav: {
    dashboard: string;
    societies: string;
    flats: string;
    residents: string;
    visitors: string;
    deliveries: string;
    domesticHelp: string;
    vehicles: string;
    maintenance: string;
    payments: string;
    accounting: string;
    expenses: string;
    complaints: string;
    amenities: string;
    announcements: string;
    polls: string;
    meetings: string;
    staff: string;
    vendors: string;
    assets: string;
    inventory: string;
    documents: string;
    reports: string;
    roles: string;
    settings: string;
    profile: string;
    community: string;
    emergency: string;
  };
  common: {
    search: string;
    save: string;
    cancel: string;
    delete: string;
    approve: string;
    reject: string;
    exportCsv: string;
    loading: string;
    noResults: string;
    signOut: string;
  };
}

export const dictionaries: Record<SupportedLocale, Dictionary> = {
  en: {
    appName: "Community360",
    tagline: "Smart Gated Community & Apartment Management",
    nav: {
      dashboard: "Dashboard",
      societies: "Societies",
      flats: "Flats & Towers",
      residents: "Residents",
      visitors: "Visitors",
      deliveries: "Deliveries",
      domesticHelp: "Domestic Help",
      vehicles: "Vehicles & Parking",
      maintenance: "Maintenance",
      payments: "Payments",
      accounting: "Accounting",
      expenses: "Expenses",
      complaints: "Help Desk",
      amenities: "Amenities",
      announcements: "Notices",
      polls: "Polls & Surveys",
      meetings: "Meetings",
      staff: "Staff",
      vendors: "Vendors",
      assets: "Assets",
      inventory: "Inventory",
      documents: "Documents",
      reports: "Reports",
      roles: "Roles & RBAC",
      settings: "Settings",
      profile: "Profile",
      community: "Community",
      emergency: "Emergency SOS",
    },
    common: {
      search: "Search flats, residents, invoices...",
      save: "Save Changes",
      cancel: "Cancel",
      delete: "Delete",
      approve: "Approve",
      reject: "Reject",
      exportCsv: "Export CSV",
      loading: "Loading...",
      noResults: "No matching records found",
      signOut: "Sign Out",
    },
  },
  hi: {
    appName: "Community360",
    tagline: "स्मार्ट गेटेड कम्युनिटी और अपार्टमेंट प्रबंधन",
    nav: {
      dashboard: "डैशबोर्ड",
      societies: "सोसाइटीज़",
      flats: "फ्लैट और टावर",
      residents: "निवासी",
      visitors: "आगंतुक",
      deliveries: "डिलीवरी",
      domesticHelp: "घरेलू सहायक",
      vehicles: "वाहन और पार्किंग",
      maintenance: "मेंटेनेंस",
      payments: "भुगतान",
      accounting: "लेखा",
      expenses: "खर्च",
      complaints: "सहायता डेस्क",
      amenities: "सुविधाएँ",
      announcements: "सूचनाएँ",
      polls: "पोल और सर्वे",
      meetings: "बैठकें",
      staff: "कर्मचारी",
      vendors: "वेंडर",
      assets: "संपत्ति",
      inventory: "इन्वेंटरी",
      documents: "दस्तावेज़",
      reports: "रिपोर्ट्स",
      roles: "भूमिकाएँ",
      settings: "सेटिंग्स",
      profile: "प्रोफ़ाइल",
      community: "समुदाय",
      emergency: "आपातकालीन SOS",
    },
    common: {
      search: "फ्लैट, निवासी या रसीद खोजें...",
      save: "सहेजें",
      cancel: "रद्द करें",
      delete: "हटाएँ",
      approve: "स्वीकृत करें",
      reject: "अस्वीकृत करें",
      exportCsv: "CSV निर्यात",
      loading: "लोड हो रहा है...",
      noResults: "कोई रिकॉर्ड नहीं मिला",
      signOut: "लॉग आउट",
    },
  },
  bn: {
    appName: "Community360",
    tagline: "স্মার্ট গেটেড কমিউনিটি ও অ্যাপার্টমেন্ট ম্যানেজমেন্ট",
    nav: {
      dashboard: "ড্যাশবোর্ড",
      societies: "সোসাইটি",
      flats: "ফ্ল্যাট ও টাওয়ার",
      residents: "বাসিন্দা",
      visitors: "অতিথি",
      deliveries: "ডেলিভারি",
      domesticHelp: "গৃহসহায়ক",
      vehicles: "গাড়ি ও পার্কিং",
      maintenance: "রক্ষণাবেক্ষণ",
      payments: "পেমেন্ট",
      accounting: "হিসাবরক্ষণ",
      expenses: "খরচ",
      complaints: "হেল্প ডেস্ক",
      amenities: "সুবিধাসমূহ",
      announcements: "নোটিশ",
      polls: "পোল ও জরিপ",
      meetings: "মিটিং",
      staff: "কর্মী",
      vendors: "ভেন্ডর",
      assets: "সম্পদ",
      inventory: "ইনভেন্টরি",
      documents: "নথিপত্র",
      reports: "রিপোর্ট",
      roles: "ভূমিকা ও অনুমতি",
      settings: "সেটিংস",
      profile: "প্রোফাইল",
      community: "কমিউনিটি",
      emergency: "জরুরি SOS",
    },
    common: {
      search: "ফ্ল্যাট, বাসিন্দা বা ইনভয়েস খুঁজুন...",
      save: "সংরক্ষণ করুন",
      cancel: "বাতিল",
      delete: "মুছুন",
      approve: "অনুমোদন",
      reject: "প্রত্যাখ্যান",
      exportCsv: "CSV এক্সপোর্ট",
      loading: "লোড হচ্ছে...",
      noResults: "কোনো তথ্য পাওয়া যায়নি",
      signOut: "সাইন আউট",
    },
  },
};

export function getDictionary(locale: string | undefined): Dictionary {
  if (locale === "hi" || locale === "bn") return dictionaries[locale];
  return dictionaries.en;
}
