
import React, { useState, useEffect, useCallback } from 'react';
import { Product, Notification, SiteSettings } from './types';
import { INITIAL_PRODUCTS, ADMIN_PASSWORD, CONTACT_WHATSAPP } from './constants';
import Header from './components/Header';
import Hero from './components/Hero';
import ProductGrid from './components/ProductGrid';
import Footer from './components/Footer';
import WhatsAppButton from './components/WhatsAppButton';
import PasswordModal from './components/PasswordModal';
import AdminPanel from './components/AdminPanel';
import ShoppingCart from './components/ShoppingCart';
import UpdatePrompt from './components/UpdatePrompt';
import DeleteConfirmModal from './components/DeleteConfirmModal';
import NotificationCenter from './components/NotificationCenter';
import Dashboard from './components/Dashboard';
import ProductDetailModal from './components/ProductDetailModal';
import { CheckCircleIcon, InformationCircleIcon, CodeBracketIcon } from './components/Icons';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';
import Chatbot from './components/Chatbot';

const DevModeBanner: React.FC = () => {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-yellow-500 text-gray-900 px-4 py-1 text-center text-[10px] z-50 flex items-center justify-center space-x-2 rtl:space-x-reverse font-bold shadow-2xl uppercase tracking-tighter">
      <CodeBracketIcon className="w-3 h-3" />
      <p>Developer Mode Active | Alt + M to Toggle Admin Tools</p>
    </div>
  );
};

const DEFAULT_SETTINGS: SiteSettings = {
  heroTitle: "مرحباً بكم في حلم الوزن والرشاقة",
  heroSubtitle: "مركزكم المتكامل لعلاج السمنة والنحافة، تغذية الرياضيين، التغذية العلاجية، وتغذية الأطفال والحوامل.",
  heroBannerText: "نضمن لكم نزولاً في الوزن يتراوح بين 4 إلى 12 كيلوغراماً شهرياً ببرامجنا المتخصصة."
};

const App: React.FC = () => {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cart, setCart] = useState<Map<string, number>>(new Map());
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [visitorCount, setVisitorCount] = useState(0);
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [productToDeleteId, setProductToDeleteId] = useState<string | null>(null);
  
  // تهيئة فورية من الذاكرة المحلية لمنع التغير المفاجئ في الواجهة
  const [isDevMode, setIsDevMode] = useState(() => {
    try {
      return localStorage.getItem('isDevMode') === 'true';
    } catch {
      return false;
    }
  });

  const [productViews, setProductViews] = useState<Record<string, number>>({});
  const [isSyncing, setIsSyncing] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const addNotification = useCallback((message: string, type: 'success' | 'info' = 'info') => {
    const id = Date.now();
    const icon = type === 'success' 
      ? <CheckCircleIcon className="w-6 h-6 text-green-400" />
      : <InformationCircleIcon className="w-6 h-6 text-blue-400" />;
    setNotifications(prev => [...prev, { id, message, type, icon }]);
    setTimeout(() => setNotifications(prev => prev.filter(n => n.id !== id)), 4000);
  }, []);

  const loadGlobalData = useCallback(async () => {
    setIsSyncing(true);
    try {
      const response = await fetch('./site-data.json', { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        if (data.products && Array.isArray(data.products)) setProducts(data.products);
        if (data.settings) setSettings(data.settings);
        setHasUnsavedChanges(false);
      }
    } catch (e) {
      console.warn('Sync failed: using offline data.');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    const initApp = async () => {
      try {
        const localProducts = localStorage.getItem('products');
        const localSettings = localStorage.getItem('siteSettings');
        
        if (localProducts) {
          setProducts(JSON.parse(localProducts));
          setHasUnsavedChanges(true);
        }
        if (localSettings) {
          setSettings(JSON.parse(localSettings));
          setHasUnsavedChanges(true);
        }

        const views = localStorage.getItem('productViews');
        if (views) setProductViews(JSON.parse(views));

        const storedCart = localStorage.getItem('cart');
        if (storedCart) setCart(new Map(JSON.parse(storedCart)));

        const storedVisitors = localStorage.getItem('dreamweight_total_visitors') || '0';
        let current = parseInt(storedVisitors, 10) || 0;
        if (!sessionStorage.getItem('dreamweight_visitor_session')) {
          current += 1;
          localStorage.setItem('dreamweight_total_visitors', current.toString());
          sessionStorage.setItem('dreamweight_visitor_session', 'true');
        }
        setVisitorCount(current);
      } catch (err) {
        console.error('Storage error:', err);
      }

      await loadGlobalData();
    };

    initApp();
  }, [loadGlobalData]);

  useEffect(() => {
    try {
      localStorage.setItem('isDevMode', String(isDevMode));
      if (hasUnsavedChanges) {
        localStorage.setItem('products', JSON.stringify(products));
        localStorage.setItem('siteSettings', JSON.stringify(settings));
      } else {
        localStorage.removeItem('products');
        localStorage.removeItem('siteSettings');
      }
      localStorage.setItem('cart', JSON.stringify(Array.from(cart.entries())));
      localStorage.setItem('productViews', JSON.stringify(productViews));
    } catch (e) {}
  }, [isDevMode, products, cart, productViews, settings, hasUnsavedChanges]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'KeyM') {
        e.preventDefault();
        setIsDevMode(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handlePasswordSubmit = (password: string) => {
    if (password === ADMIN_PASSWORD) {
      setIsAdmin(true);
      setIsPasswordModalOpen(false);
      setPasswordError('');
      addNotification('تم الدخول كمسؤول.', 'success');
    } else {
      setPasswordError('كلمة المرور غير صحيحة.');
    }
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    setCart(prev => {
      const next = new Map(prev);
      if (quantity <= 0) next.delete(productId);
      else next.set(productId, Math.min(quantity, product.stock));
      return next;
    });
  };

  const handleViewProduct = useCallback(async (product: Product) => {
    setProductViews(prev => ({
      ...prev,
      [product.id]: (Number(prev[product.id]) || 0) + 1
    }));
    setViewingProduct(product);
    setRecommendations([]);
    setIsLoadingRecs(true);
    try {
      const others = products.filter(p => p.id !== product.id).map(p => ({ id: p.id, name: p.name }));
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `أنت خبير تغذية، اقترح 3 منتجات من القائمة التالية تناسب من يهتم بـ "${product.name}": ${JSON.stringify(others)}. أرجع JSON فقط بمصفوفة recommended_ids.`,
        config: { responseMimeType: "application/json" }
      });
      const data = JSON.parse(response.text || '{"recommended_ids":[]}');
      const ids = data.recommended_ids || [];
      setRecommendations(ids.map((id: string) => products.find(p => p.id === id)).filter(Boolean));
    } catch {
    } finally {
      setIsLoadingRecs(false);
    }
  }, [products]);

  const cartItemCount = Array.from(cart.values()).reduce((sum: number, qty: number) => sum + qty, 0);

  return (
    <div className="bg-gray-900 text-white min-h-screen font-sans selection:bg-yellow-500 selection:text-gray-900" dir="rtl">
      <NotificationCenter notifications={notifications} />
      
      <Header 
        onAdminClick={() => setIsPasswordModalOpen(true)} 
        isAdmin={isAdmin} 
        onLogout={() => setIsAdmin(false)} 
        cartItemCount={cartItemCount} 
        onCartClick={() => setIsCartOpen(true)} 
        visitorCount={visitorCount} 
        onDashboardClick={() => setIsDashboardOpen(true)} 
        isDevMode={isDevMode} 
        isSyncing={isSyncing} 
        logoUrl={settings.logoUrl}
        hasUnsavedChanges={hasUnsavedChanges}
      />

      <main>
        <Hero 
          title={settings.heroTitle}
          subtitle={settings.heroSubtitle}
          bannerText={settings.heroBannerText}
        />
        <ProductGrid 
          products={products} 
          isAdmin={isAdmin} 
          onEdit={p => { setEditingProduct(p); setIsAdminPanelOpen(true); }} 
          onDelete={id => setProductToDeleteId(id)} 
          onAddToCart={id => handleUpdateQuantity(id, (Number(cart.get(id)) || 0) + 1)} 
          onAddNew={() => { setEditingProduct(null); setIsAdminPanelOpen(true); }} 
          cart={cart} 
          onUpdateQuantity={handleUpdateQuantity} 
          isDevMode={isDevMode} 
          onView={handleViewProduct} 
        />
      </main>

      <Footer />
      
      {!isChatbotOpen && <WhatsAppButton phoneNumber={CONTACT_WHATSAPP} />}
      
      {isDevMode && isPasswordModalOpen && <PasswordModal onClose={() => setIsPasswordModalOpen(false)} onSubmit={handlePasswordSubmit} error={passwordError} />}
      {isDevMode && productToDeleteId && <DeleteConfirmModal onClose={() => setProductToDeleteId(null)} onConfirm={() => { setProducts(products.filter(p => p.id !== productToDeleteId)); setProductToDeleteId(null); setHasUnsavedChanges(true); addNotification('تم حذف المنتج.'); }} />}
      
      {isDevMode && isAdminPanelOpen && (
        <AdminPanel 
          product={editingProduct} 
          onClose={() => setIsAdminPanelOpen(false)} 
          onSave={p => { 
            if (p.id) setProducts(products.map(old => old.id === p.id ? { ...old, ...p } as Product : old)); 
            else setProducts([{ ...p, id: Date.now().toString() } as Product, ...products]); 
            setHasUnsavedChanges(true);
            setIsAdminPanelOpen(false); 
          }} 
          onGenerateDescription={async (n: string) => { 
            setIsGeneratingDescription(true); 
            try {
              const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
              const r: GenerateContentResponse = await ai.models.generateContent({ 
                model: 'gemini-3-flash-preview', 
                contents: `اكتب وصف تسويقي لمنتج "${n}" لمركز حلم الوزن بتبوك.` 
              }); 
              return r.text || '';
            } catch {
              return 'وصف المنتج غير متوفر حالياً.';
            } finally {
              setIsGeneratingDescription(false);
            }
          }} 
          isGeneratingDescription={isGeneratingDescription} 
        />
      )}

      {isDevMode && isDashboardOpen && (
        <Dashboard 
          onClose={() => setIsDashboardOpen(false)} 
          stats={{ visitorCount, productCount: products.length, products, productViews }} 
          onExport={() => { 
            const dataToExport = { products, settings };
            const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: 'application/json' }); 
            const url = URL.createObjectURL(blob); 
            const a = document.createElement('a'); a.href = url; a.download = 'site-data.json'; a.click(); 
            addNotification('تم تحميل ملف التحديث بنجاح.', 'info');
          }} 
          onImport={e => { 
            const f = e.target.files?.[0]; 
            if (f) { 
              const r = new FileReader(); 
              r.onload = (ev) => { 
                try { 
                  const data = JSON.parse(ev.target?.result as string);
                  if (data.products) setProducts(data.products);
                  if (data.settings) setSettings(data.settings);
                  setHasUnsavedChanges(true);
                  addNotification('تم استيراد البيانات.'); 
                } catch { 
                  addNotification('خطأ في قراءة الملف.'); 
                } 
              }; 
              r.readAsText(f); 
            } 
          }} 
          settings={settings}
          onSaveSettings={(newSettings) => {
            setSettings(newSettings);
            setHasUnsavedChanges(true);
            addNotification('تم حفظ الإعدادات.', 'success');
          }}
          hasUnsavedChanges={hasUnsavedChanges}
          onDiscardChanges={() => {
              localStorage.removeItem('products');
              localStorage.removeItem('siteSettings');
              loadGlobalData();
              addNotification('تمت العودة للنسخة الرسمية.');
          }}
        />
      )}

      {viewingProduct && <ProductDetailModal product={viewingProduct} onClose={() => setViewingProduct(null)} cart={cart} onUpdateQuantity={handleUpdateQuantity} onViewProduct={handleViewProduct} recommendations={recommendations} isLoadingRecs={isLoadingRecs} />}
      <ShoppingCart isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} products={products} onUpdateQuantity={handleUpdateQuantity} onClearCart={() => setCart(new Map())} />
      {showUpdatePrompt && <UpdatePrompt onUpdate={() => window.location.reload()} />}
      {isDevMode && <DevModeBanner />}
      <Chatbot products={products} isOpen={isChatbotOpen} onToggle={() => setIsChatbotOpen(!isChatbotOpen)} />
    </div>
  );
};

export default App;
