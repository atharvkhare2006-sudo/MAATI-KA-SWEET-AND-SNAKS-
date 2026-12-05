import { createContext, useContext, useState } from 'react';

const TRANSLATIONS = {
  en: {
    navHome: 'Home',
    navMenu: 'Menu',
    navTrack: 'Track Order',
    navOrders: 'My Orders',
    navSignIn: 'Sign In',
    navSignOut: 'Sign Out',
    navBag: 'Bag',
    heroTitle: 'Hand-crafted Mithai & Crunchy Namkeen',
    heroDesc:
      'Steamed Ukadiche Modak, ghee-brushed Puran Poli, crisp Bhajani Chakli, and light-roast Nashik Poha Chivda prepared in small morning batches with pure A2 cow ghee.',
    heroExplore: 'Explore Full Menu',
    heroOrder: 'Order',
    heroSpecialties: '12 Specialties',
    heroSpecialtiesSub: 'Steamed, roasted & hand-rolled',
    heroFreeDelivery: '₹499+ Free',
    heroFreeDeliverySub: 'Same-day kitchen dispatch',
    heroPayTrack: 'COD + UPI QR',
    heroPayTrackSub: 'Live status tracking on every box',
    heroBatchPrefix: "Today's Morning Batch:",
    heroInspectPack: 'Inspect Pack',
    catTitle: 'Shop by Kitchen Craft',
    catDesc: 'Four distinct traditions prepared without palm oil or artificial essence.',
    viewAll: 'View All Items',
    bestTitle: 'Kitchen Bestsellers',
    bestDesc: 'Filter our freshest batches and add straight to your bag.',
    chefFav: "Chef's Favorites",
    browseAll: 'Browse all',
    trackTitle: 'Track Your Kitchen Order Live',
    trackDesc:
      'Enter your Maati Ka order code to see real-time progress from kitchen preparation to doorstep delivery.',
    trackPlaceholder: 'Enter order code, e.g. MK-261205-1001',
    trackBtn: 'Track Status',
    trySample: 'Try sample order:',
    menuTitle: 'Full Sweet & Snack Menu',
    menuDesc: 'Browse every handcrafted sweet, crunchy namkeen, and fasting specialty.',
    searchPlaceholder: 'Search modak, puran poli, chakli, chivda, ghee...',
    allCategories: 'All Categories',
    addToBag: 'Add',
    bagTitle: 'Your Sweet Bag',
    bagEmpty:
      'Your bag is waiting for fresh Ukadiche Modak, Puran Poli, or crunchy Bhajani Chakli.',
    checkoutTitle: 'Checkout & Delivery',
    stepAddress: '1. Delivery Address',
    stepPayment: '2. Payment Method',
    codTitle: 'Cash on Delivery (COD)',
    codDesc: 'Pay via cash or doorstep UPI scan when your sweets arrive.',
    upiTitle: 'Dynamic UPI QR Code (Exact Locked Bill Amount)',
    rzpTitle: 'Razorpay Online (UPI / Cards / Netbanking)',
    downloadBill: 'Download Bill',
    printBill: 'Print / Save PDF',
    whatsappAdmin: 'Send on Admin WhatsApp',
    myOrdersTitle: 'My Orders',
    myOrdersDesc: 'Review past mithai boxes and track active deliveries.',
    liveTrackingTitle: 'Live Order Tracking',
    liveTrackingDesc: 'Live delivery progress updated directly from our Pune Kitchen Desk.',
    stagePLACED: 'Order Placed',
    stageCONFIRMED: 'Confirmed',
    stagePREPARING: 'Preparing Fresh',
    stageOUT_FOR_DELIVERY: 'Out for Delivery',
    stageDELIVERED: 'Delivered',
    checkoutBtn: 'Checkout',
    viewCartBtn: 'View Cart',
    subtotal: 'Subtotal',
    delivery: 'Delivery',
    total: 'Total',
    free: 'Free',
  },
  hi: {
    navHome: 'होम',
    navMenu: 'मेन्यू',
    navTrack: 'ऑर्डर ट्रैक',
    navOrders: 'मेरे ऑर्डर',
    navSignIn: 'लॉगिन',
    navSignOut: 'लॉगआउट',
    navBag: 'बैग',
    heroTitle: 'ताज़ी हस्तनिर्मित मिठाई और कुरकुरा नमकीन',
    heroDesc:
      'शुद्ध देसी गाय के घी से बने भाप वाले उकडीचे मोदक, पूरन पोली, कुरकुरी भाजनी चकली और हल्का भुना नाशिक पोहा चिवड़ा — हर सुबह ताज़ा बैच।',
    heroExplore: 'पूरा मेन्यू देखें',
    heroOrder: 'ऑर्डर करें',
    heroSpecialties: '12 ख़ास आइटम',
    heroSpecialtiesSub: 'हाथ से बने और शुद्ध घी में तैयार',
    heroFreeDelivery: '₹499+ मुफ़्त',
    heroFreeDeliverySub: 'उसी दिन किचन से डिस्पैच',
    heroPayTrack: 'COD + UPI QR',
    heroPayTrackSub: 'हर बॉक्स पर लाइव ट्रैकिंग',
    heroBatchPrefix: 'आज का ताज़ा बैच:',
    heroInspectPack: 'पैकेट देखें',
    catTitle: 'श्रेणी के अनुसार चुनें',
    catDesc: 'बिना पाम ऑयल और बिना मिलावट की चार पारंपरिक श्रेणियाँ।',
    viewAll: 'सभी आइटम देखें',
    bestTitle: 'किचन बेस्टसेलर्स',
    bestDesc: 'अपनी पसंद की ताज़ा मिठाई या नमकीन चुनें और सीधे बैग में जोड़ें।',
    chefFav: 'ख़ास पसंद',
    browseAll: 'सभी देखें',
    trackTitle: 'अपने ऑर्डर को लाइव ट्रैक करें',
    trackDesc:
      'किचन में तैयारी से लेकर घर पहुँचने तक का लाइव स्टेटस देखने के लिए अपना ऑर्डर कोड डालें।',
    trackPlaceholder: 'ऑर्डर कोड डालें, जैसे MK-261205-1001',
    trackBtn: 'स्टेटस देखें',
    trySample: 'डेमो ऑर्डर देखें:',
    menuTitle: 'पूरा मिठाई और नमकीन मेन्यू',
    menuDesc: 'हर शुद्ध घी मिठाई, कुरकुरा नमकीन और उपवास स्पेशल देखें।',
    searchPlaceholder: 'मोदक, पूरन पोली, चकली, चिवड़ा खोजें...',
    allCategories: 'सभी श्रेणियाँ',
    addToBag: 'जोड़ें',
    bagTitle: 'आपका स्वीट बैग',
    bagEmpty: 'आपका बैग खाली है — ताज़ा उकडीचे मोदक, पूरन पोली या चकली जोड़ें।',
    checkoutTitle: 'चेकआउट और डिलीवरी',
    stepAddress: '1. डिलीवरी का पता',
    stepPayment: '2. पेमेंट का तरीका',
    codTitle: 'कैश ऑन डिलीवरी (COD)',
    codDesc: 'ऑर्डर मिलने पर घर पर नकद या UPI से पेमेंट करें।',
    upiTitle: 'डायनामिक UPI QR कोड (सटीक बिल राशि लॉक)',
    rzpTitle: 'Razorpay ऑनलाइन (UPI / कार्ड / नेटबैंकिंग)',
    downloadBill: 'बिल डाउनलोड करें',
    printBill: 'प्रिंट / PDF सेव करें',
    whatsappAdmin: 'एडमिन WhatsApp पर भेजें',
    myOrdersTitle: 'मेरे ऑर्डर',
    myOrdersDesc: 'पिछले ऑर्डर और चल रही डिलीवरी का विवरण देखें।',
    liveTrackingTitle: 'लाइव ऑर्डर ट्रैकिंग',
    liveTrackingDesc: 'पुणे किचन डेस्क से लाइव डिलीवरी अपडेट।',
    stagePLACED: 'ऑर्डर प्राप्त',
    stageCONFIRMED: 'कन्फर्म हुआ',
    stagePREPARING: 'ताज़ा तैयार हो रहा है',
    stageOUT_FOR_DELIVERY: 'डिलीवरी के लिए निकला',
    stageDELIVERED: 'डिलीवर हो गया',
    checkoutBtn: 'चेकआउट करें',
    viewCartBtn: 'बैग देखें',
    subtotal: 'उप-योग',
    delivery: 'डिलीवरी शुल्क',
    total: 'कुल राशि',
    free: 'मुफ़्त',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('maati_ui_lang');
    return saved === 'hi' ? 'hi' : 'en';
  });

  function toggleLang() {
    setLang((prev) => {
      const next = prev === 'en' ? 'hi' : 'en';
      localStorage.setItem('maati_ui_lang', next);
      return next;
    });
  }

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <LanguageContext.Provider value={{ lang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
