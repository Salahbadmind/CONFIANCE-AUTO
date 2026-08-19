/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useMemo } from 'react';
import { 
  Lock, Key, Plus, Edit2, Trash2, CheckCircle, ArrowRight, X, Image as ImageIcon, 
  Upload, Phone, MessageCircle, MapPin, RefreshCw, AlertTriangle, Shield, Eye,
  LayoutDashboard, Car as CarIcon, Settings, Search, LogOut, Download, Mail, Check,
  Gauge, Palette, ArrowUpRight, DollarSign, Globe, Layers, ChevronRight, Video,
  FileText, Star, Paperclip, Share2, ExternalLink, Compass, Navigation, Sparkles, Tag,
  Database, Server, HardDrive, CheckCircle2, Copy, Crown, Activity, Sliders,
  Calendar as CalendarIcon, Users, CalendarCheck, CalendarX, CheckCheck, KeyRound, Clock, BookmarkCheck, PhoneCall,
  ClipboardList
} from 'lucide-react';
import { Car, Language, CarLocation, FuelType, Transmission, ShowroomInfo, ServiceType, RentalBooking } from '../types';
import { getTranslation } from '../translations';
import { SHOWROOM_INFO, DEFAULT_SERVICE_TYPES } from '../constants';
import { parseMapLocation, resolveMapLocationAsync, DEFAULT_ALGERIA_COORDS } from '../lib/mapUtils';
import { RentalAvailabilityCalendar, formatDateKey } from './RentalAvailabilityCalendar';
import { 
  getStoredCredentials, 
  updateSupabaseCredentials, 
  testSupabaseHealth, 
  isValidSupabaseConfig,
  SupabaseHealthReport 
} from '../lib/supabaseClient';
import { syncAllToSupabase } from '../lib/dbService';

interface AdminPanelProps {
  cars: Car[];
  lang: Language;
  settings?: ShowroomInfo;
  isAdmin: boolean;
  onLogin: (email: string, pass: string) => boolean;
  onLogout: () => void;
  onSaveCar: (car: Car) => void;
  onDeleteCar: (carId: string) => void;
  onConvertLocation?: (carId: string) => void;
  onResetCatalog: () => void;
  onSaveSettings?: (newSettings: ShowroomInfo) => void;
  onUpdateCredentials?: (email: string, pass: string) => void;
  onClose: () => void;
}

const AdminPanel: React.FC<AdminPanelProps> = ({
  cars,
  lang,
  settings,
  isAdmin,
  onLogin,
  onLogout,
  onSaveCar,
  onDeleteCar,
  onResetCatalog,
  onSaveSettings,
  onUpdateCredentials,
  onClose
}) => {
  const t = getTranslation(lang);

  // Email & Password Auth State
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  // Dashboard Active Tab: 'overview' | 'inventory' | 'rentals' | 'services' | 'settings' | 'security'
  const [activeTab, setActiveTab] = useState<'overview' | 'inventory' | 'rentals' | 'services' | 'settings' | 'security'>('overview');

  // Rental Bookings Management State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<RentalBooking | null>(null);
  const [bookingCarId, setBookingCarId] = useState<string>('');
  const [bookingClientName, setBookingClientName] = useState<string>('');
  const [bookingClientPhone, setBookingClientPhone] = useState<string>('');
  const [bookingStartDate, setBookingStartDate] = useState<string>(() => formatDateKey(new Date()));
  const [bookingEndDate, setBookingEndDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return formatDateKey(d);
  });
  const [bookingRentalMode, setBookingRentalMode] = useState<'without_driver' | 'with_driver'>('without_driver');
  const [bookingDailyPrice, setBookingDailyPrice] = useState<number>(9500);
  const [bookingTotalPrice, setBookingTotalPrice] = useState<number>(28500);
  const [bookingStatus, setBookingStatus] = useState<'confirmed' | 'active' | 'completed' | 'cancelled'>('confirmed');
  const [bookingNotes, setBookingNotes] = useState<string>('');
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState<string>('');
  const [deletingBooking, setDeletingBooking] = useState<{ booking: RentalBooking; car: Car } | null>(null);
  
  // Rental Dashboard Filter, Search and Sub-tab state
  const [rentalSubTab, setRentalSubTab] = useState<'calendar' | 'bookings_log'>('calendar');
  const [rentalFilterCarId, setRentalFilterCarId] = useState<string>('all');
  const [rentalStatusFilter, setRentalStatusFilter] = useState<string>('all');
  const [rentalSearchQuery, setRentalSearchQuery] = useState<string>('');
  const [selectedCalendarCarId, setSelectedCalendarCarId] = useState<string>('');

  // CMS Settings Local Form State
  const initialSettings = settings || SHOWROOM_INFO;
  const [cmsName, setCmsName] = useState(initialSettings.name || 'KADEX DZ');
  const [cmsTagline, setCmsTagline] = useState(initialSettings.tagline || initialSettings.taglineAr || 'صالة العرض بعنابة (الشط) - تسليم فوري 🇩🇿');
  const [cmsLogoUrl, setCmsLogoUrl] = useState(initialSettings.logoUrl || '');
  const [cmsPhone1, setCmsPhone1] = useState(initialSettings.phone1 || '+213 550 12 34 56');
  const [cmsPhone2, setCmsPhone2] = useState(initialSettings.phone2 || '+213 661 98 76 54');
  const [cmsWhatsapp, setCmsWhatsapp] = useState(initialSettings.whatsapp || '+213550123456');
  const [cmsEmail, setCmsEmail] = useState(initialSettings.email || 'contact@kadex-dz.com');
  const [cmsAddressAr, setCmsAddressAr] = useState(initialSettings.addressAr || 'حي البساتين، الشراقة، الجزائر العاصمة');
  const [cmsAddressFr, setCmsAddressFr] = useState(initialSettings.addressFr || 'Cité Les Vergers, Chéraga, Alger');
  const [cmsAddressEn, setCmsAddressEn] = useState(initialSettings.addressEn || 'Les Vergers, Cheraga, Algiers');
  const [cmsWorkingHoursAr, setCmsWorkingHoursAr] = useState(initialSettings.workingHoursAr || 'السبت - الخميس: 08:30 صباحاً - 07:00 مساءً');
  const [cmsGoogleMapsUrl, setCmsGoogleMapsUrl] = useState(initialSettings.googleMapsUrl || 'https://maps.google.com/?q=36.7667,2.9500');
  const [cmsMapEmbedUrl, setCmsMapEmbedUrl] = useState(initialSettings.mapEmbedUrl || '');
  const [cmsHeroBgType, setCmsHeroBgType] = useState<'gradient' | 'image' | 'video'>(initialSettings.heroBgType || 'gradient');
  const [cmsHeroBgUrl, setCmsHeroBgUrl] = useState(initialSettings.heroBgUrl || '');
  const [cmsHeroOverlayOpacity, setCmsHeroOverlayOpacity] = useState<number>(initialSettings.heroOverlayOpacity ?? 75);
  const [cmsFacebook, setCmsFacebook] = useState(initialSettings.facebook || 'https://facebook.com');
  const [cmsInstagram, setCmsInstagram] = useState(initialSettings.instagram || 'https://instagram.com');
  const [cmsTiktok, setCmsTiktok] = useState(initialSettings.tiktok || 'https://tiktok.com');
  const [cmsSaveSuccess, setCmsSaveSuccess] = useState(false);
  const [mapResolving, setMapResolving] = useState(false);
  const [mapResolvedCoords, setMapResolvedCoords] = useState<{ lat?: number; lng?: number } | null>(() => {
    const p = parseMapLocation(initialSettings.googleMapsUrl || initialSettings.mapEmbedUrl);
    return p.lat && p.lng ? { lat: p.lat, lng: p.lng } : null;
  });

  // Service Types / Categories CMS State
  const [cmsServiceTypes, setCmsServiceTypes] = useState<ServiceType[]>(() => {
    if (initialSettings.serviceTypes && initialSettings.serviceTypes.length > 0) {
      return initialSettings.serviceTypes;
    }
    return DEFAULT_SERVICE_TYPES;
  });
  const [serviceSuccessMsg, setServiceSuccessMsg] = useState('');
  const [isAddingService, setIsAddingService] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  
  // New/Edit Service Type Form State
  const [serviceFormId, setServiceFormId] = useState('');
  const [serviceFormNameAr, setServiceFormNameAr] = useState('');
  const [serviceFormNameFr, setServiceFormNameFr] = useState('');
  const [serviceFormNameEn, setServiceFormNameEn] = useState('');
  const [serviceFormBadgeAr, setServiceFormBadgeAr] = useState('');
  const [serviceFormBadgeFr, setServiceFormBadgeFr] = useState('');
  const [serviceFormBadgeEn, setServiceFormBadgeEn] = useState('');
  const [serviceFormIcon, setServiceFormIcon] = useState('🚗');
  const [serviceFormDescAr, setServiceFormDescAr] = useState('');
  const [serviceFormDescFr, setServiceFormDescFr] = useState('');
  const [serviceFormDescEn, setServiceFormDescEn] = useState('');

  // Admin Account & Credentials State (For Owner to change login info)
  const [adminEmailSetting, setAdminEmailSetting] = useState(initialSettings.adminEmail || 'admin@nacer.dz');
  const [newPasswordSetting, setNewPasswordSetting] = useState('');
  const [confirmPasswordSetting, setConfirmPasswordSetting] = useState('');
  const [showAdminNewPass, setShowAdminNewPass] = useState(false);
  const [showAdminConfirmPass, setShowAdminConfirmPass] = useState(false);
  const [securitySuccess, setSecuritySuccess] = useState(false);
  const [securityError, setSecurityError] = useState('');

  // Auto-resolve Google Maps URLs and shortlinks
  React.useEffect(() => {
    const raw = (cmsGoogleMapsUrl || '').trim();
    if (!raw) {
      setMapResolvedCoords(null);
      return;
    }

    // Try synchronous parse first
    const sync = parseMapLocation(raw, cmsAddressAr || cmsAddressFr);
    if (sync.lat && sync.lng) {
      setMapResolvedCoords({ lat: sync.lat, lng: sync.lng });
      setCmsMapEmbedUrl(sync.embedUrl);
      return;
    }

    // If it's a shortened link or redirect URL, resolve asynchronously
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      let active = true;
      setMapResolving(true);
      const timer = setTimeout(async () => {
        try {
          const resolved = await resolveMapLocationAsync(raw, cmsAddressAr || cmsAddressFr);
          if (active && resolved) {
            if (resolved.embedUrl) setCmsMapEmbedUrl(resolved.embedUrl);
            if (resolved.lat && resolved.lng) {
              setMapResolvedCoords({ lat: resolved.lat, lng: resolved.lng });
            }
          }
        } catch (err) {
          console.warn('Map resolution warning:', err);
        } finally {
          if (active) setMapResolving(false);
        }
      }, 500);

      return () => {
        active = false;
        clearTimeout(timer);
      };
    }
  }, [cmsGoogleMapsUrl, cmsAddressAr, cmsAddressFr]);

  // Sync settings whenever props update
  React.useEffect(() => {
    if (settings) {
      if (settings.name !== undefined) setCmsName(settings.name);
      if (settings.tagline !== undefined) setCmsTagline(settings.tagline);
      else if (settings.taglineAr !== undefined) setCmsTagline(settings.taglineAr);
      if (settings.logoUrl !== undefined) setCmsLogoUrl(settings.logoUrl || '');
      if (settings.phone1 !== undefined) setCmsPhone1(settings.phone1);
      if (settings.phone2 !== undefined) setCmsPhone2(settings.phone2);
      if (settings.whatsapp !== undefined) setCmsWhatsapp(settings.whatsapp);
      if (settings.email !== undefined) setCmsEmail(settings.email);
      if (settings.adminEmail !== undefined) setAdminEmailSetting(settings.adminEmail);
      if (settings.addressAr !== undefined) setCmsAddressAr(settings.addressAr);
      if (settings.addressFr !== undefined) setCmsAddressFr(settings.addressFr);
      if (settings.addressEn !== undefined) setCmsAddressEn(settings.addressEn);
      if (settings.workingHoursAr !== undefined) setCmsWorkingHoursAr(settings.workingHoursAr);
      if (settings.googleMapsUrl !== undefined) setCmsGoogleMapsUrl(settings.googleMapsUrl);
      if (settings.mapEmbedUrl !== undefined) setCmsMapEmbedUrl(settings.mapEmbedUrl);
      if (settings.heroBgType !== undefined) setCmsHeroBgType(settings.heroBgType);
      if (settings.heroBgUrl !== undefined) setCmsHeroBgUrl(settings.heroBgUrl);
      if (settings.heroOverlayOpacity !== undefined) setCmsHeroOverlayOpacity(settings.heroOverlayOpacity);
      if (settings.facebook !== undefined) setCmsFacebook(settings.facebook);
      if (settings.instagram !== undefined) setCmsInstagram(settings.instagram);
      if (settings.tiktok !== undefined) setCmsTiktok(settings.tiktok);
      if (settings.serviceTypes && settings.serviceTypes.length > 0) {
        setCmsServiceTypes(settings.serviceTypes);
      }
    }
  }, [settings]);

  // Save Service Types Helper
  const persistServiceTypes = (updatedList: ServiceType[]) => {
    setCmsServiceTypes(updatedList);
    const newSettings: ShowroomInfo = {
      ...initialSettings,
      name: cmsName,
      tagline: cmsTagline,
      taglineAr: cmsTagline,
      logoUrl: cmsLogoUrl,
      phone1: cmsPhone1,
      phone2: cmsPhone2,
      whatsapp: cmsWhatsapp,
      email: cmsEmail,
      addressAr: cmsAddressAr,
      addressFr: cmsAddressFr,
      addressEn: cmsAddressEn,
      workingHoursAr: cmsWorkingHoursAr,
      googleMapsUrl: cmsGoogleMapsUrl,
      mapEmbedUrl: cmsMapEmbedUrl,
      heroBgType: cmsHeroBgType,
      heroBgUrl: cmsHeroBgUrl,
      heroOverlayOpacity: cmsHeroOverlayOpacity,
      facebook: cmsFacebook,
      instagram: cmsInstagram,
      tiktok: cmsTiktok,
      serviceTypes: updatedList,
    };
    if (onSaveSettings) {
      onSaveSettings(newSettings);
    }
    setServiceSuccessMsg('تم حفظ وتحديث أنواع وخدمات المعرض بنجاح!');
    setTimeout(() => setServiceSuccessMsg(''), 4000);
  };

  const handleToggleServiceType = (id: string) => {
    const updated = cmsServiceTypes.map(st => {
      if (st.id === id) {
        return { ...st, enabled: st.enabled === false ? true : false };
      }
      return st;
    });
    persistServiceTypes(updated);
  };

  const handleDeleteServiceType = (id: string) => {
    if (id === 'algeria_showroom') {
      alert('لا يمكن حذف الصنف الأساسي (سيارات متوفرة في الجزائر)');
      return;
    }
    const updated = cmsServiceTypes.filter(st => st.id !== id);
    persistServiceTypes(updated);
  };

  const handleOpenAddService = () => {
    setEditingServiceId(null);
    setServiceFormId(`type_${Date.now()}`);
    setServiceFormNameAr('');
    setServiceFormNameFr('');
    setServiceFormNameEn('');
    setServiceFormBadgeAr('');
    setServiceFormBadgeFr('');
    setServiceFormBadgeEn('');
    setServiceFormIcon('🏷️');
    setServiceFormDescAr('');
    setServiceFormDescFr('');
    setServiceFormDescEn('');
    setIsAddingService(true);
  };

  const handleOpenEditService = (st: ServiceType) => {
    setEditingServiceId(st.id);
    setServiceFormId(st.id);
    setServiceFormNameAr(st.nameAr);
    setServiceFormNameFr(st.nameFr || '');
    setServiceFormNameEn(st.nameEn || '');
    setServiceFormBadgeAr(st.badgeAr || '');
    setServiceFormBadgeFr(st.badgeFr || '');
    setServiceFormBadgeEn(st.badgeEn || '');
    setServiceFormIcon(st.icon || '🏷️');
    setServiceFormDescAr(st.descriptionAr || '');
    setServiceFormDescFr(st.descriptionFr || '');
    setServiceFormDescEn(st.descriptionEn || '');
    setIsAddingService(true);
  };

  const handleSaveServiceForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceFormNameAr.trim()) {
      alert('يرجى كتابة اسم الخدمة باللغة العربية');
      return;
    }

    const rawId = serviceFormId.trim() || `type_${Date.now()}`;
    const cleanId = rawId.toLowerCase().replace(/[^a-z0-9_]/g, '_');

    const newService: ServiceType = {
      id: cleanId,
      nameAr: serviceFormNameAr.trim(),
      nameFr: serviceFormNameFr.trim() || serviceFormNameAr.trim(),
      nameEn: serviceFormNameEn.trim() || serviceFormNameAr.trim(),
      badgeAr: serviceFormBadgeAr.trim() || serviceFormNameAr.trim(),
      badgeFr: serviceFormBadgeFr.trim() || serviceFormNameFr.trim() || serviceFormBadgeAr.trim(),
      badgeEn: serviceFormBadgeEn.trim() || serviceFormNameEn.trim() || serviceFormBadgeAr.trim(),
      icon: serviceFormIcon.trim() || '🏷️',
      descriptionAr: serviceFormDescAr.trim() || undefined,
      descriptionFr: serviceFormDescFr.trim() || undefined,
      descriptionEn: serviceFormDescEn.trim() || undefined,
      enabled: true,
    };

    let updatedList: ServiceType[];
    if (editingServiceId) {
      updatedList = cmsServiceTypes.map(st => st.id === editingServiceId ? newService : st);
    } else {
      updatedList = [...cmsServiceTypes, newService];
    }

    persistServiceTypes(updatedList);
    setIsAddingService(false);
    setEditingServiceId(null);
  };

  // Form Modal / Edit / Delete state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCar, setEditingCar] = useState<Car | null>(null);
  const [deletingCar, setDeletingCar] = useState<Car | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteSuccessMsg, setDeleteSuccessMsg] = useState('');

  // Delete car handler
  const handleConfirmDelete = async () => {
    if (!deletingCar) return;
    setIsDeleting(true);
    try {
      const urlsToDelete: string[] = [];
      if (deletingCar.mainImage) urlsToDelete.push(deletingCar.mainImage);
      if (Array.isArray(deletingCar.images)) {
        deletingCar.images.forEach(img => {
          if (img) urlsToDelete.push(img);
        });
      }
      if (deletingCar.ficheTechnique) urlsToDelete.push(deletingCar.ficheTechnique);

      await onDeleteCar(deletingCar.id);

      // Trigger background cleanup of Cloudflare R2 / local uploads assets
      if (urlsToDelete.length > 0) {
        deleteAssetsFromServer(urlsToDelete);
      }

      setDeleteSuccessMsg(`تم حذف سيارة ${deletingCar.brand} ${deletingCar.model} بنجاح!`);
      if (isFormOpen && editingCar?.id === deletingCar.id) {
        setIsFormOpen(false);
        setEditingCar(null);
      }
      setDeletingCar(null);
      setTimeout(() => {
        setDeleteSuccessMsg('');
      }, 4000);
    } catch (err) {
      console.error("Failed to delete car:", err);
    } finally {
      setIsDeleting(false);
    }
  };

  // Car Form Fields (Vehicle specs & dynamic service type)
  const [carServiceType, setCarServiceType] = useState<string>('algeria_showroom');
  const [brand, setBrand] = useState('Chery');
  const [model, setModel] = useState('Tiggo 8 Pro Max');
  const [year, setYear] = useState<number>(2024);
  const [priceDzd, setPriceDzd] = useState<number>(5800000);
  const [phone, setPhone] = useState('+213 550 12 34 56');
  const [whatsapp, setWhatsapp] = useState('+213550123456');
  const [mileage, setMileage] = useState('0 كم (جديدة)');
  const [exteriorColor, setExteriorColor] = useState('أبيض لؤلؤي / Blanc Nacré');
  const [interiorColor, setInteriorColor] = useState('جلد بني فاخر / Cuir Marron');
  const [fuelType, setFuelType] = useState<FuelType>('Essence');
  const [transmission, setTransmission] = useState<Transmission>('Automatic');
  const [specsInput, setSpecsInput] = useState('شاشة 12.3 بوصة, كاميرا 360°, مقاعد جلدية, فتحة سقف بانوراما');
  const [descAr, setDescAr] = useState('');
  const [descFr, setDescFr] = useState('');
  const [descEn, setDescEn] = useState('');
  
  // Rental specific form state
  const [rentalMinDays, setRentalMinDays] = useState<number>(3);
  const [rentalAvailability, setRentalAvailability] = useState<'both' | 'without_driver_only' | 'with_driver_only'>('both');
  const [rentalPriceWithoutDriver, setRentalPriceWithoutDriver] = useState<number>(9500);
  const [rentalPriceWithDriver, setRentalPriceWithDriver] = useState<number>(14000);
  const [rentalConditionsAr, setRentalConditionsAr] = useState('رخصة سياقة سارية لأكثر من سنتين + إيداع بطاقة الهوية أو ضمان مالي.');
  const [rentalUnavailableDates, setRentalUnavailableDates] = useState<string[]>([]);
  const [newBlockedDateInput, setNewBlockedDateInput] = useState<string>('');
  // China import / shipping state
  const [shippingDuration, setShippingDuration] = useState('30 إلى 45 يوم');
  
  // Fiche Technique & Photos
  const [ficheTechnique, setFicheTechnique] = useState('');
  const [ficheTechniqueName, setFicheTechniqueName] = useState('');
  const [mainImage, setMainImage] = useState('https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&q=80&w=1200');
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);

  // Search in Admin Table
  const [adminSearch, setAdminSearch] = useState('');

  // Preset Color Options
  const EXTERIOR_COLOR_OPTIONS = [
    'أبيض لؤلؤي / Blanc Nacré',
    'أسود ميتاليك / Noir Métallisé',
    'رمادي ناردو / Gris Nardo',
    'رمادي فضي / Gris Argent',
    'أزرق ملكي / Bleu Nuit',
    'أحمر بوردو / Rouge Bordeau',
    'بني برونزي / Marron Bronze',
    'أخضر زيتي / Vert Olive',
    'ذهبي شامبانيا / Or Champagne'
  ];

  const INTERIOR_COLOR_OPTIONS = [
    'جلد بني فاخر / Cuir Marron',
    'جلد كونياك أنيق / Cuir Cognac',
    'جلد أسود مطرز / Cuir Noir',
    'جلد بيج ملكي / Cuir Beige',
    'جلد أحمر وأسود / Rouge & Noir',
    'قماش رمادي فخم / Tissu Gris',
    'جلد أبيض وأزرق / Cuir Blanc & Bleu'
  ];

  // Helper to compress images before saving (Iteratively adjusts quality & size to ensure <100KB)
  const compressImage = (dataUrl: string, maxWidth = 1200, maxHeight = 1200, quality = 0.8): Promise<string> => {
    return new Promise((resolve) => {
      // Check if it's already a regular URL (e.g., from unsplash or uploaded path)
      if (!dataUrl || !dataUrl.startsWith('data:')) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = dataUrl;
      img.onload = () => {
        let scale = 1.0;
        let currentQuality = quality;
        
        const tryCompress = (): string => {
          let width = Math.round(img.width * scale);
          let height = Math.round(img.height * scale);
          
          if (scale === 1.0 && (width > maxWidth || height > maxHeight)) {
            if (width / height > maxWidth / maxHeight) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }
          
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return dataUrl;
          
          ctx.drawImage(img, 0, 0, width, height);
          return canvas.toDataURL('image/jpeg', currentQuality);
        };

        let result = tryCompress();
        let bytes = Math.round((result.length - result.indexOf(',') - 1) * 3 / 4);
        
        // Iteratively reduce size and quality if the image exceeds 100KB (102,400 bytes)
        let attempts = 0;
        const maxAttempts = 15;
        while (bytes > 100 * 1024 && attempts < maxAttempts) {
          attempts++;
          if (currentQuality > 0.3) {
            currentQuality -= 0.15;
          } else {
            scale *= 0.8;
            currentQuality = Math.max(0.15, currentQuality - 0.05);
          }
          result = tryCompress();
          bytes = Math.round((result.length - result.indexOf(',') - 1) * 3 / 4);
        }
        
        console.log(`Image compressed to ${Math.round(bytes / 1024)}KB after ${attempts} attempts.`);
        resolve(result);
      };
      img.onerror = () => resolve(dataUrl);
    });
  };

  // Helper to upload base64 images/files to the server-side Cloudflare/local backend
  const uploadImageToServer = async (base64Data: string): Promise<string> => {
    if (!base64Data || !base64Data.startsWith('data:')) {
      return base64Data;
    }
    try {
      const response = await fetch('/api/upload-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Data })
      });
      if (!response.ok) {
        throw new Error('Server returned error status');
      }
      const data = await response.json();
      return data.url || base64Data;
    } catch (err) {
      console.warn('Failed to upload image to server, using base64 fallback:', err);
      return base64Data;
    }
  };

  // Helper to delete unused images/files from the Cloudflare R2 bucket/local backend
  const deleteAssetsFromServer = async (urls: string[]): Promise<void> => {
    const cleanUrls = urls.filter(url => url && typeof url === 'string');
    if (cleanUrls.length === 0) return;
    try {
      console.log('Sending assets for deletion:', cleanUrls);
      const response = await fetch('/api/delete-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls: cleanUrls })
      });
      if (!response.ok) {
        throw new Error('Server returned error status');
      }
      const data = await response.json();
      console.log('Deleted assets response:', data);
    } catch (err) {
      console.warn('Failed to delete assets from server:', err);
    }
  };

  // Logo Upload Handler
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      if (event.target?.result) {
        const rawBase64 = event.target.result as string;
        const compressed = await compressImage(rawBase64, 500, 500, 0.9);
        const finalUrl = await uploadImageToServer(compressed);
        setCmsLogoUrl(finalUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  // Car Photos Upload Handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = async (event) => {
        if (event.target?.result) {
          const rawBase64 = event.target.result as string;
          const compressed = await compressImage(rawBase64);
          const finalUrl = await uploadImageToServer(compressed);
          setUploadedPhotos(prev => [...prev, finalUrl]);
          if (!mainImage || mainImage.includes('unsplash')) {
            setMainImage(finalUrl);
          }
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Fiche Technique File Upload Handler
  const handleFicheTechniqueUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      if (event.target?.result) {
        const rawBase64 = event.target.result as string;
        const finalUrl = await uploadImageToServer(rawBase64);
        setFicheTechnique(finalUrl);
        setFicheTechniqueName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  // Hero Background File Upload Handler
  const handleHeroBgFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      if (event.target?.result) {
        const rawBase64 = event.target.result as string;
        if (file.type.startsWith('image/')) {
          const compressed = await compressImage(rawBase64, 1920, 1080, 0.8);
          const finalUrl = await uploadImageToServer(compressed);
          setCmsHeroBgUrl(finalUrl);
          setCmsHeroBgType('image');
        } else {
          // Upload PDF, docs, or videos directly
          const finalUrl = await uploadImageToServer(rawBase64);
          setCmsHeroBgUrl(finalUrl);
          setCmsHeroBgType(file.type.startsWith('video/') ? 'video' : 'image');
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Save General CMS Settings
  const handleSaveCmsSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    let cleanInput = (cmsGoogleMapsUrl || '').trim();

    // If user pasted full <iframe> HTML snippet, extract the src URL
    if (cleanInput.includes('<iframe')) {
      const srcMatch = cleanInput.match(/src=["']([^"']+)["']/i);
      if (srcMatch && srcMatch[1]) {
        cleanInput = srcMatch[1];
        setCmsGoogleMapsUrl(cleanInput);
      }
    }

    // Always compute fresh embed URL from current input, avoiding stale defaults
    const immediateParsed = parseMapLocation(cleanInput, cmsAddressAr || cmsAddressFr);
    let finalEmbed = immediateParsed.embedUrl;
    let finalDirect = cleanInput || immediateParsed.directMapsUrl;

    if (cleanInput.startsWith('http://') || cleanInput.startsWith('https://')) {
      try {
        const resolved = await resolveMapLocationAsync(cleanInput, cmsAddressAr || cmsAddressFr);
        if (resolved?.embedUrl) {
          finalEmbed = resolved.embedUrl;
        }
        if (resolved?.directMapsUrl) {
          finalDirect = resolved.directMapsUrl;
        }
        if (resolved?.lat && resolved?.lng) {
          setMapResolvedCoords({ lat: resolved.lat, lng: resolved.lng });
        }
      } catch (err) {
        console.warn('Map save resolution warning:', err);
      }
    } else if (immediateParsed.lat && immediateParsed.lng) {
      setMapResolvedCoords({ lat: immediateParsed.lat, lng: immediateParsed.lng });
    }

    setCmsMapEmbedUrl(finalEmbed);

    const newSettings: ShowroomInfo = {
      ...initialSettings,
      name: cmsName,
      tagline: cmsTagline,
      taglineAr: cmsTagline,
      logoUrl: cmsLogoUrl,
      phone1: cmsPhone1,
      phone2: cmsPhone2,
      whatsapp: cmsWhatsapp,
      email: cmsEmail,
      addressAr: cmsAddressAr,
      addressFr: cmsAddressFr,
      addressEn: cmsAddressEn,
      workingHoursAr: cmsWorkingHoursAr,
      googleMapsUrl: cleanInput,
      mapEmbedUrl: finalEmbed,
      heroBgType: cmsHeroBgType,
      heroBgUrl: cmsHeroBgUrl,
      heroOverlayOpacity: cmsHeroOverlayOpacity,
      facebook: cmsFacebook,
      instagram: cmsInstagram,
      tiktok: cmsTiktok,
      serviceTypes: cmsServiceTypes,
    };

    // Check for replaced/removed media for CMS Settings
    const settingsUrlsToDelete: string[] = [];
    if (initialSettings.logoUrl && initialSettings.logoUrl !== cmsLogoUrl) {
      settingsUrlsToDelete.push(initialSettings.logoUrl);
    }
    if (initialSettings.heroBgUrl && initialSettings.heroBgUrl !== cmsHeroBgUrl) {
      settingsUrlsToDelete.push(initialSettings.heroBgUrl);
    }
    if (settingsUrlsToDelete.length > 0) {
      deleteAssetsFromServer(settingsUrlsToDelete);
    }

    if (onSaveSettings) {
      onSaveSettings(newSettings);
    }
    setCmsSaveSuccess(true);
    setTimeout(() => setCmsSaveSuccess(false), 3500);
  };

  // Save Security Credentials (Admin Email & Password)
  const handleSaveSecurityCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityError('');
    setSecuritySuccess(false);

    const emailToSet = adminEmailSetting.trim().toLowerCase();
    if (!emailToSet || !emailToSet.includes('@')) {
      setSecurityError('يرجى إدخال بريد إلكتروني صالح للإدارة (مثال: owner@nacer.dz)');
      return;
    }

    if (newPasswordSetting.trim().length > 0) {
      if (newPasswordSetting.trim().length < 6) {
        setSecurityError('يجب أن تتكون كلمة المرور الجديدة من 6 خانات أو أكثر.');
        return;
      }
      if (newPasswordSetting.trim() !== confirmPasswordSetting.trim()) {
        setSecurityError('كلمة المرور الجديدة وتأكيد كلمة المرور غير متطابقتين.');
        return;
      }
    }

    const passwordToSet = newPasswordSetting.trim() ? newPasswordSetting.trim() : (initialSettings.adminPassword || 'naceradmin#2026!Pass');

    const updatedSettings: ShowroomInfo = {
      ...initialSettings,
      adminEmail: emailToSet,
      adminPassword: passwordToSet,
    };

    if (onSaveSettings) {
      onSaveSettings(updatedSettings);
    }
    if (onUpdateCredentials) {
      onUpdateCredentials(emailToSet, passwordToSet);
    }

    setSecuritySuccess(true);
    setNewPasswordSetting('');
    setConfirmPasswordSetting('');
    setTimeout(() => setSecuritySuccess(false), 5000);
  };



  // Handle Login Submit
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput.trim()) {
      setAuthError('يرجى كتابة البريد الإلكتروني وكلمة المرور للدخول');
      return;
    }
    const success = onLogin(emailInput, passwordInput);
    if (!success) {
      setAuthError('بيانات الدخول غير صحيحة! يرجى التأكد من البريد الإلكتروني وكلمة المرور.');
    } else {
      setAuthError('');
      setPasswordInput('');
    }
  };

  const openAddModal = () => {
    setEditingCar(null);
    const defaultType = cmsServiceTypes.find(st => st.enabled !== false)?.id || 'algeria_showroom';
    setCarServiceType(defaultType);
    setBrand('Chery');
    setModel('Tiggo 8 Pro 2024');
    setYear(2024);
    setPriceDzd(4500000);
    setPhone(cmsPhone1 || '+213 550 12 34 56');
    setWhatsapp(cmsWhatsapp || '+213550123456');
    setMileage('0 كم (جديدة)');
    setExteriorColor('أبيض لؤلؤي / Blanc Nacré');
    setInteriorColor('جلد بني فاخر / Cuir Marron');
    setFuelType('Essence');
    setTransmission('Automatic');
    setSpecsInput('شاشة 12.3 بوصة, كاميرا 360°, مقاعد جلدية, فتحة سقف بانوراما');
    setDescAr('سيارة عائلية فاخرة مجهزة بجميع مواصفات الراحة والأمان متوفرة بلمح البصر في المعرض بالجزائر.');
    setDescFr('SUV neuf haut de gamme avec garantie et livraison immédiate.');
    setDescEn('Brand new luxury SUV with full options and immediate availability.');
    setRentalMinDays(3);
    setRentalAvailability('both');
    setRentalPriceWithoutDriver(9500);
    setRentalPriceWithDriver(14000);
    setRentalConditionsAr('رخصة سياقة سارية لأكثر من سنتين + إيداع بطاقة الهوية أو ضمان مالي.');
    setRentalUnavailableDates([]);
    setNewBlockedDateInput('');
    setShippingDuration('30 إلى 45 يوم');
    setMainImage('');
    setUploadedPhotos([]);
    setFicheTechnique('');
    setFicheTechniqueName('');
    setIsFormOpen(true);
  };

  const openEditModal = (car: Car) => {
    setEditingCar(car);
    setCarServiceType(car.serviceType || 'algeria_showroom');
    setBrand(car.brand);
    setModel(car.model);
    setYear(car.year);
    setPriceDzd(car.priceDzd);
    setPhone(car.phone);
    setWhatsapp(car.whatsapp);
    setMileage(car.mileage || '0 كم');
    setExteriorColor(car.exteriorColor || car.color || 'أبيض لؤلؤي / Blanc Nacré');
    setInteriorColor(car.interiorColor || 'جلد بني فاخر / Cuir Marron');
    setFuelType(car.fuelType);
    setTransmission(car.transmission);
    setSpecsInput(car.specs ? car.specs.join(', ') : '');
    setDescAr(car.description?.ar || '');
    setDescFr(car.description?.fr || '');
    setDescEn(car.description?.en || '');
    setRentalMinDays(car.rentalMinDays || 3);
    setRentalAvailability(car.rentalAvailability || 'both');
    setRentalPriceWithoutDriver(car.rentalPriceWithoutDriver || car.priceDzd || 9500);
    setRentalPriceWithDriver(car.rentalPriceWithDriver || 14000);
    setRentalConditionsAr(car.rentalConditionsAr || 'رخصة سياقة سارية لأكثر من سنتين + إيداع بطاقة الهوية أو ضمان مالي.');
    setRentalUnavailableDates(car.rentalUnavailableDates || []);
    setNewBlockedDateInput('');
    setShippingDuration(car.shippingDuration || '30 إلى 45 يوم');
    setMainImage(car.mainImage || '');
    
    const existingImgs = [car.mainImage, ...(car.images || [])].filter((img, idx, self) => img && self.indexOf(img) === idx);
    setUploadedPhotos(existingImgs);
    setFicheTechnique(car.ficheTechnique || '');
    setFicheTechniqueName(car.ficheTechniqueName || '');
    setIsFormOpen(true);
  };

  const handleFormSave = (e: React.FormEvent) => {
    e.preventDefault();

    const allImages = uploadedPhotos.filter(Boolean);
    const fallbackImage = 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&q=80&w=1200';
    
    const chosenMainImage = (mainImage && allImages.includes(mainImage)) 
      ? mainImage 
      : (allImages[0] || fallbackImage);

    const parsedSpecs = specsInput
      .split(',')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    const effectiveRentalRate = Number(rentalPriceWithoutDriver) || Number(rentalPriceWithDriver) || 0;
    const calculatedPriceDzd = carServiceType === 'car_rental' ? effectiveRentalRate : (Number(priceDzd) || 0);
    const calculatedFormattedPrice = carServiceType === 'car_rental'
      ? (effectiveRentalRate > 0 ? `${new Intl.NumberFormat('fr-DZ').format(effectiveRentalRate)} د.ج / يوم` : 'حسب المدة')
      : (calculatedPriceDzd > 0 ? `${new Intl.NumberFormat('fr-DZ').format(calculatedPriceDzd)} د.ج` : 'حسب الطلب');

    const newCar: Car = {
      id: editingCar ? editingCar.id : `car-${Date.now()}`,
      brand: brand || 'Geely',
      model: model || 'Coolray',
      year: Number(year) || 2024,
      priceDzd: calculatedPriceDzd,
      priceFormatted: calculatedFormattedPrice,
      location: 'algeria', // Showroom inventory location
      serviceType: carServiceType || 'algeria_showroom',
      phone: phone || '+213 550 12 34 56',
      whatsapp: whatsapp || '+213550123456',
      mileage: mileage || '0 كم',
      exteriorColor: exteriorColor || 'أبيض لؤلؤي',
      interiorColor: interiorColor || 'جلد بني فاخر',
      color: exteriorColor || 'أبيض لؤلؤي',
      fuelType,
      transmission,
      mainImage: chosenMainImage,
      images: allImages.length > 0 ? allImages : [chosenMainImage],
      ficheTechnique: ficheTechnique || undefined,
      ficheTechniqueName: ficheTechniqueName || undefined,
      specs: parsedSpecs.length > 0 ? parsedSpecs : ['شاشة لمس عالية الدقة', 'كاميرا 360°'],
      description: {
        ar: descAr || `${brand} ${model} ${year} متوفرة الآن في صالة العرض للتسليم أو الطلب.`,
        fr: descFr || `${brand} ${model} ${year} disponible dans notre showroom.`,
        en: descEn || `${brand} ${model} ${year} available now in showroom.`
      },
      featured: true,
      createdAt: editingCar?.createdAt || new Date().toISOString().split('T')[0],
      rentalMinDays: carServiceType === 'car_rental' ? Number(rentalMinDays) || 3 : undefined,
      rentalAvailability: carServiceType === 'car_rental' ? rentalAvailability : undefined,
      rentalPriceWithoutDriver: carServiceType === 'car_rental' && rentalAvailability !== 'with_driver_only' ? Number(rentalPriceWithoutDriver) || calculatedPriceDzd : undefined,
      rentalPriceWithDriver: carServiceType === 'car_rental' && rentalAvailability !== 'without_driver_only' ? Number(rentalPriceWithDriver) || (calculatedPriceDzd + 4000) : undefined,
      rentalConditionsAr: carServiceType === 'car_rental' ? rentalConditionsAr : undefined,
      rentalUnavailableDates: carServiceType === 'car_rental' ? rentalUnavailableDates : undefined,
      rentalBookings: editingCar?.rentalBookings || undefined,
      shippingDuration: carServiceType === 'china_import' ? shippingDuration : undefined
    };

    // Check for replaced/removed media if editing an existing car
    if (editingCar) {
      const oldUrls: string[] = [];
      if (editingCar.mainImage) oldUrls.push(editingCar.mainImage);
      if (Array.isArray(editingCar.images)) {
        editingCar.images.forEach(img => {
          if (img) oldUrls.push(img);
        });
      }
      if (editingCar.ficheTechnique) oldUrls.push(editingCar.ficheTechnique);

      // Unify new images & documents
      const newUrls = new Set<string>();
      if (chosenMainImage) newUrls.add(chosenMainImage);
      allImages.forEach(img => {
        if (img) newUrls.add(img);
      });
      if (ficheTechnique) newUrls.add(ficheTechnique);

      // Find any old URL that is NOT in the new list
      const orphanedUrls = oldUrls.filter(url => url && !newUrls.has(url));
      
      if (orphanedUrls.length > 0) {
        deleteAssetsFromServer(orphanedUrls);
      }
    }

    onSaveCar(newCar);
    setIsFormOpen(false);
  };

  // Rental Management Calculations
  const rentalCars = cars.filter(c => (c.serviceType || 'algeria_showroom') === 'car_rental' || c.rentalPriceWithoutDriver || c.rentalPriceWithDriver);
  
  // Flatten all rental bookings across all rental cars
  const allBookings: { booking: RentalBooking; car: Car }[] = [];
  cars.forEach(car => {
    if (car.rentalBookings && Array.isArray(car.rentalBookings)) {
      car.rentalBookings.forEach(booking => {
        allBookings.push({ booking, car });
      });
    }
  });

  // Sort bookings by startDate desc
  allBookings.sort((a, b) => (b.booking.startDate || '').localeCompare(a.booking.startDate || ''));

  const activeBookings = allBookings.filter(b => b.booking.status !== 'cancelled');
  const totalRentalRevenue = allBookings
    .filter(b => b.booking.status !== 'cancelled')
    .reduce((acc, b) => acc + (Number(b.booking.totalPrice) || 0), 0);

  // Filtered Bookings for the Rentals Tab Data Table
  const filteredBookings = allBookings.filter(item => {
    const { booking, car } = item;
    if (rentalFilterCarId !== 'all' && booking.carId !== rentalFilterCarId) {
      return false;
    }
    if (rentalStatusFilter !== 'all' && booking.status !== rentalStatusFilter) {
      return false;
    }
    if (rentalSearchQuery.trim()) {
      const q = rentalSearchQuery.toLowerCase().trim();
      const matchClient = (booking.clientName || '').toLowerCase().includes(q);
      const matchPhone = (booking.clientPhone || '').toLowerCase().includes(q);
      const matchCar = `${car.brand} ${car.model}`.toLowerCase().includes(q);
      const matchNotes = (booking.notes || '').toLowerCase().includes(q);
      if (!matchClient && !matchPhone && !matchCar && !matchNotes) {
        return false;
      }
    }
    return true;
  });

  // Helper to calculate rental days
  const calculateDays = (start: string, end: string): number => {
    if (!start || !end || end < start) return 1;
    const s = new Date(start);
    const e = new Date(end);
    s.setHours(0, 0, 0, 0);
    e.setHours(0, 0, 0, 0);
    const diff = Math.abs(e.getTime() - s.getTime());
    return Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1;
  };

  // Target car for the currently active booking modal
  const selectedBookingTargetCar = useMemo(() => {
    return cars.find(c => c.id === bookingCarId);
  }, [cars, bookingCarId]);

  // Existing active bookings for the selected car (excluding the one being edited)
  const existingBookedPeriods = useMemo(() => {
    if (!selectedBookingTargetCar) return [];
    const active = (selectedBookingTargetCar.rentalBookings || []).filter(
      b => b.status !== 'cancelled' && (!editingBooking || b.id !== editingBooking.id)
    );
    return active.map(b => ({
      id: b.id,
      startDate: b.startDate,
      endDate: b.endDate,
      clientName: b.clientName,
      clientPhone: b.clientPhone
    }));
  }, [selectedBookingTargetCar, editingBooking]);

  // Real-time conflict detector between chosen date range and already reserved days
  const bookingConflict = useMemo(() => {
    if (!selectedBookingTargetCar || !bookingStartDate || !bookingEndDate) return null;
    if (bookingEndDate < bookingStartDate) return null;

    const s = new Date(bookingStartDate);
    const e = new Date(bookingEndDate);
    s.setHours(0, 0, 0, 0);
    e.setHours(0, 0, 0, 0);

    const activeBookings = (selectedBookingTargetCar.rentalBookings || []).filter(
      b => b.status !== 'cancelled' && (!editingBooking || b.id !== editingBooking.id)
    );

    const manualBlockedDates = new Set(selectedBookingTargetCar.rentalUnavailableDates || []);

    const conflictingDates: string[] = [];
    let conflictClientName: string | null = null;
    let conflictClientPhone: string | null = null;

    let cur = new Date(s);
    while (cur <= e) {
      const dateKey = formatDateKey(cur);
      const matched = activeBookings.find(b => {
        return b.startDate && b.endDate && dateKey >= b.startDate && dateKey <= b.endDate;
      });

      if (matched) {
        conflictingDates.push(dateKey);
        if (!conflictClientName) {
          conflictClientName = matched.clientName;
          conflictClientPhone = matched.clientPhone;
        }
      } else if (manualBlockedDates.has(dateKey)) {
        conflictingDates.push(dateKey);
        if (!conflictClientName) {
          conflictClientName = 'حجب يدوي في التقويم';
        }
      }
      cur.setDate(cur.getDate() + 1);
    }

    if (conflictingDates.length > 0) {
      return {
        hasConflict: true,
        conflictingDates,
        conflictClientName,
        conflictClientPhone
      };
    }
    return null;
  }, [selectedBookingTargetCar, bookingStartDate, bookingEndDate, editingBooking]);

  // Open Add Booking Modal
  const handleOpenAddBooking = (defaultCarId?: string) => {
    setEditingBooking(null);
    const selectedCar = (defaultCarId ? cars.find(c => c.id === defaultCarId) : null) || rentalCars[0] || cars[0];
    const cId = selectedCar?.id || '';
    setBookingCarId(cId);
    setBookingClientName('');
    setBookingClientPhone('+213 ');
    const todayStr = formatDateKey(new Date());
    setBookingStartDate(todayStr);
    const in3 = new Date();
    in3.setDate(in3.getDate() + (selectedCar?.rentalMinDays || 3) - 1);
    const in3Str = formatDateKey(in3);
    setBookingEndDate(in3Str);
    setBookingRentalMode('without_driver');
    const daily = selectedCar?.rentalPriceWithoutDriver || selectedCar?.priceDzd || 9500;
    setBookingDailyPrice(daily);
    const days = calculateDays(todayStr, in3Str);
    setBookingTotalPrice(daily * days);
    setBookingStatus('confirmed');
    setBookingNotes('');
    setIsBookingModalOpen(true);
  };

  // Open Edit Booking Modal
  const handleOpenEditBooking = (booking: RentalBooking) => {
    setEditingBooking(booking);
    setBookingCarId(booking.carId);
    setBookingClientName(booking.clientName);
    setBookingClientPhone(booking.clientPhone);
    setBookingStartDate(booking.startDate);
    setBookingEndDate(booking.endDate);
    setBookingRentalMode(booking.rentalMode || 'without_driver');
    setBookingDailyPrice(booking.dailyPrice || 9500);
    setBookingTotalPrice(booking.totalPrice || 28500);
    setBookingStatus(booking.status || 'confirmed');
    setBookingNotes(booking.notes || '');
    setIsBookingModalOpen(true);
  };

  // Save Booking (Add or Update)
  const handleSaveBookingForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingCarId) {
      alert('يرجى اختيار سيارة الكراء');
      return;
    }
    if (!bookingClientName.trim()) {
      alert('يرجى إدخال اسم ولقب الزبون');
      return;
    }
    if (!bookingClientPhone.trim()) {
      alert('يرجى إدخال رقم هاتف الزبون');
      return;
    }
    if (!bookingStartDate || !bookingEndDate || bookingEndDate < bookingStartDate) {
      alert('يرجى اختيار تواريخ صحيحة للحجز (تاريخ النهاية يجب أن يكون بعد تاريخ البداية)');
      return;
    }

    if (bookingConflict && bookingConflict.hasConflict) {
      alert(`⚠️ لا يمكن تأكيد الحجز!\n\nالسيارة محجوزة مسبقاً في التواريخ التالية:\n${bookingConflict.conflictingDates.join(' ، ')}\n(الزبون: ${bookingConflict.conflictClientName || 'حجز سابق'})\n\nيرجى اختيار تواريخ أخرى شاغرة لمنع الحجز المزدوج.`);
      return;
    }

    const targetCar = cars.find(c => c.id === bookingCarId);
    if (!targetCar) {
      alert('السيارة المختارة غير موجودة');
      return;
    }

    const bookingId = editingBooking ? editingBooking.id : `booking_${Date.now()}`;
    const newBooking: RentalBooking = {
      id: bookingId,
      carId: bookingCarId,
      clientName: bookingClientName.trim(),
      clientPhone: bookingClientPhone.trim(),
      startDate: bookingStartDate,
      endDate: bookingEndDate,
      rentalMode: bookingRentalMode,
      dailyPrice: Number(bookingDailyPrice) || 0,
      totalPrice: Number(bookingTotalPrice) || 0,
      status: bookingStatus,
      notes: bookingNotes.trim() || undefined,
      createdAt: editingBooking?.createdAt || new Date().toISOString()
    };

    // Update the car's rentalBookings list
    const currentBookings = targetCar.rentalBookings || [];
    let updatedBookings: RentalBooking[];
    if (editingBooking) {
      updatedBookings = currentBookings.map(b => b.id === editingBooking.id ? newBooking : b);
    } else {
      updatedBookings = [...currentBookings, newBooking];
    }

    // Recompute unavailable dates from all active bookings + existing manually blocked dates
    const unavDates = new Set<string>(targetCar.rentalUnavailableDates || []);
    
    // Add all days of this booking if not cancelled
    if (bookingStatus !== 'cancelled') {
      const s = new Date(bookingStartDate);
      const e = new Date(bookingEndDate);
      s.setHours(0, 0, 0, 0);
      e.setHours(0, 0, 0, 0);
      let cur = new Date(s);
      while (cur <= e) {
        unavDates.add(formatDateKey(cur));
        cur.setDate(cur.getDate() + 1);
      }
    }

    const updatedCar: Car = {
      ...targetCar,
      rentalBookings: updatedBookings,
      rentalUnavailableDates: Array.from(unavDates)
    };

    onSaveCar(updatedCar);
    setIsBookingModalOpen(false);
    setEditingBooking(null);
    setBookingSuccessMsg(`تم تسجيل حجز الزبون (${newBooking.clientName}) لسيارة ${targetCar.brand} ${targetCar.model} بنجاح! الأيام أصبحت محجوزة.`);
    setTimeout(() => setBookingSuccessMsg(''), 4500);
  };

  // Open Delete / Cancel Booking Modal
  const handleOpenDeleteBookingModal = (booking: RentalBooking, car?: Car) => {
    const targetCar = car || cars.find(c => c.id === booking.carId);
    if (!targetCar) return;
    setDeletingBooking({ booking, car: targetCar });
  };

  // Confirm In-App Delete / Cancel Booking
  const handleConfirmDeleteBooking = () => {
    if (!deletingBooking) return;
    const { booking, car: initialCar } = deletingBooking;
    const targetCar = cars.find(c => c.id === booking.carId) || initialCar;
    if (!targetCar) {
      setDeletingBooking(null);
      return;
    }

    const remainingBookings = (targetCar.rentalBookings || []).filter(b => b.id !== booking.id);
    
    // Recompute unavailable dates from remaining bookings
    const datesSet = new Set<string>();
    remainingBookings.forEach(b => {
      if (b.status !== 'cancelled' && b.startDate && b.endDate) {
        const s = new Date(b.startDate);
        const e = new Date(b.endDate);
        s.setHours(0, 0, 0, 0);
        e.setHours(0, 0, 0, 0);
        let cur = new Date(s);
        while (cur <= e) {
          datesSet.add(formatDateKey(cur));
          cur.setDate(cur.getDate() + 1);
        }
      }
    });

    const updatedCar: Car = {
      ...targetCar,
      rentalBookings: remainingBookings,
      rentalUnavailableDates: Array.from(datesSet)
    };

    onSaveCar(updatedCar);
    setDeletingBooking(null);
    setBookingSuccessMsg(`تم حذف حجز الزبون (${booking.clientName}) بنجاح وتحرير الأيام في التقويم.`);
    setTimeout(() => setBookingSuccessMsg(''), 4500);
  };

  // Toggle date availability in admin calendar
  const handleToggleAdminDateAvailability = (carId: string, dateStr: string) => {
    const targetCar = cars.find(c => c.id === carId);
    if (!targetCar) return;

    const currentDates = new Set<string>(targetCar.rentalUnavailableDates || []);
    if (currentDates.has(dateStr)) {
      currentDates.delete(dateStr);
    } else {
      currentDates.add(dateStr);
    }

    const updatedCar: Car = {
      ...targetCar,
      rentalUnavailableDates: Array.from(currentDates)
    };

    onSaveCar(updatedCar);
  };

  // Calculations for dashboard analytics
  const totalCars = cars.length;
  const totalValuation = cars.reduce((acc, c) => acc + (c.priceDzd || 0), 0);
  const brandsCount = new Set(cars.map(c => c.brand)).size;

  const filteredCars = cars.filter(car => {
    const query = adminSearch.toLowerCase().trim();
    return !query || 
      car.brand.toLowerCase().includes(query) || 
      car.model.toLowerCase().includes(query) || 
      (car.exteriorColor && car.exteriorColor.toLowerCase().includes(query)) ||
      (car.interiorColor && car.interiorColor.toLowerCase().includes(query));
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/95 sm:bg-black/90 sm:backdrop-blur-xl flex items-center justify-center p-0 sm:p-4 overflow-hidden">
      
      {/* Outer Container Modal */}
      <div className="bg-[#0D1117] border-0 sm:border border-gray-800 rounded-none sm:rounded-2xl w-full max-w-7xl h-full sm:h-[92vh] sm:max-h-[94vh] flex flex-col shadow-2xl overflow-hidden text-gray-100">
        
        {/* Admin Header Bar */}
        <div className="px-3.5 py-2.5 sm:px-6 sm:py-4 bg-gray-950/95 border-b border-gray-800/90 flex items-center justify-between shrink-0 gap-2 backdrop-blur-md">
          <div className="flex items-center gap-2.5 sm:gap-3 overflow-hidden">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 p-0.5 shadow-lg shadow-amber-500/20 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-gray-950 fill-gray-950" />
            </div>
            <div className="overflow-hidden">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 className="font-extrabold text-sm sm:text-lg text-white font-cairo truncate">
                  {settings?.name || cmsName || 'KADEX DZ'}
                </h2>
                <span className="hidden sm:inline-block bg-amber-500/15 text-amber-400 text-[10px] font-black px-2 py-0.5 rounded border border-amber-500/30">
                  EXECUTIVE PRO
                </span>
                <span className="inline-flex sm:hidden w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              </div>
              <p className="text-[11px] text-gray-400 truncate hidden sm:block">
                لوحة التحكم الإدارية لإدارة مخزون المعرض بالجزائر وإعدادات النظام
              </p>
              <p className="text-[10px] text-emerald-400 truncate block sm:hidden">
                متصل بالنظام • تسليم فوري 🇩🇿
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {isAdmin && (
              <>
                {/* Mobile Quick Add Car Button */}
                <button
                  onClick={openAddModal}
                  className="sm:hidden flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 font-black text-[11px] shadow-sm active:scale-95 transition-transform"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>+ سيارة</span>
                </button>

                <button
                  onClick={onLogout}
                  className="flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-[11px] sm:text-xs font-bold transition-all"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">تسجيل الخروج</span>
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-gray-400 hover:text-white border border-gray-800 transition-colors"
              title="إغلاق لوحة التحكم"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Navigation Tabs Strip (< md) */}
        {isAdmin && (
          <div className="md:hidden bg-[#0A0E14] border-b border-gray-800/80 px-2.5 py-2 shrink-0">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth">
              
              {/* Tab 1: Overview */}
              <button
                onClick={() => setActiveTab('overview')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  activeTab === 'overview'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 font-black shadow-md shadow-amber-500/20'
                    : 'bg-gray-900/90 text-gray-400 hover:text-gray-200 border border-gray-800/80'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>نظرة عامة</span>
              </button>

              {/* Tab 2: Inventory */}
              <button
                onClick={() => setActiveTab('inventory')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  activeTab === 'inventory'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 font-black shadow-md shadow-amber-500/20'
                    : 'bg-gray-900/90 text-gray-400 hover:text-gray-200 border border-gray-800/80'
                }`}
              >
                <CarIcon className="w-3.5 h-3.5" />
                <span>المخزون</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                  activeTab === 'inventory' ? 'bg-black/20 text-gray-950' : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {cars.length}
                </span>
              </button>

              {/* Tab 3: Rentals & Bookings */}
              <button
                onClick={() => setActiveTab('rentals')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  activeTab === 'rentals'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 font-black shadow-md shadow-amber-500/20'
                    : 'bg-gray-900/90 text-gray-400 hover:text-gray-200 border border-gray-800/80'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>الحجوزات</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                  activeTab === 'rentals' ? 'bg-black/20 text-gray-950' : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {allBookings.length}
                </span>
              </button>

              {/* Tab 4: Services */}
              <button
                onClick={() => setActiveTab('services')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  activeTab === 'services'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 font-black shadow-md shadow-amber-500/20'
                    : 'bg-gray-900/90 text-gray-400 hover:text-gray-200 border border-gray-800/80'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>الخدمات</span>
              </button>

              {/* Tab 5: Settings */}
              <button
                onClick={() => setActiveTab('settings')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  activeTab === 'settings'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 font-black shadow-md shadow-amber-500/20'
                    : 'bg-gray-900/90 text-gray-400 hover:text-gray-200 border border-gray-800/80'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>الإعدادات</span>
              </button>

              {/* Tab 6: Security */}
              <button
                onClick={() => setActiveTab('security')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  activeTab === 'security'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 font-black shadow-md shadow-amber-500/20'
                    : 'bg-gray-900/90 text-gray-400 hover:text-gray-200 border border-gray-800/80'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>الأمان</span>
              </button>

            </div>
          </div>
        )}

        {/* ==================== LOGIN SCREEN ==================== */}
        {!isAdmin ? (
          <div className="p-6 sm:p-12 flex-1 flex items-center justify-center">
            <div className="w-full max-w-md bg-gray-900/90 border border-gray-800 rounded-2xl p-6 sm:p-8 shadow-2xl relative">
              
              <div className="text-center mb-6">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
                  <Lock className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-black text-white font-cairo">
                  تسجيل الدخول للوحة التحكم
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  أدخل البريد الإلكتروني وكلمة المرور الخاصة بالإدارة
                </p>
              </div>

              {/* Login Form */}
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                
                {/* Email Field */}
                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-1.5">
                    البريد الإلكتروني (Admin Email)
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="enter ur email"
                      className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl py-3 px-4 pl-10 text-sm text-white placeholder-gray-500 focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-1.5">
                    كلمة المرور (Admin Password)
                  </label>
                  <div className="relative">
                    <Key className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl py-3 px-4 pl-10 text-sm text-white placeholder-gray-500 focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-amber-400 hover:underline"
                    >
                      {showPassword ? "إخفاء" : "إظهار"}
                    </button>
                  </div>
                </div>

                {/* Auth Error Banner */}
                {authError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-950 font-black text-sm shadow-lg shadow-amber-500/25 transition-all duration-200 mt-2"
                >
                  تسجيل الدخول إلى لوحة التحكم
                </button>

              </form>

            </div>
          </div>
        ) : (
          /* ==================== LOGGED IN DASHBOARD VIEW ==================== */
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            
            {/* Pro Executive Sidebar (Right Side in RTL / Left in LTR) */}
            <aside className="hidden md:flex w-72 lg:w-80 shrink-0 bg-[#090D13] border-b md:border-b-0 md:border-l md:rtl:border-l-0 md:rtl:border-r border-gray-800/80 flex-col justify-between overflow-y-auto">
              
              {/* Top Section / Header & Nav Tabs */}
              <div className="p-3.5 sm:p-4 space-y-3.5">
                
                {/* Pro Sidebar Header / Status Pill */}
                <div className="hidden md:flex items-center justify-between p-3 rounded-xl bg-gradient-to-r from-gray-900 via-gray-900/90 to-gray-950 border border-gray-800/90 shadow-inner">
                  <div className="flex items-center gap-2.5">
                    <div className="relative">
                      <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                        <Crown className="w-4 h-4" />
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#090D13] animate-pulse"></span>
                    </div>
                    <div>
                      <div className="text-xs font-black text-white font-cairo">الإدارة التنفيذية</div>
                      <div className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1">
                        <Activity className="w-3 h-3" />
                        <span>متصل بالنظام والمزامنة</span>
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    PRO
                  </span>
                </div>

                {/* Pro Action Button: + Add Car */}
                <button
                  onClick={openAddModal}
                  className="w-full group relative overflow-hidden flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 hover:from-amber-400 hover:via-yellow-400 hover:to-amber-400 text-gray-950 font-black text-xs shadow-lg shadow-amber-500/25 transition-all duration-200"
                >
                  <div className="w-5 h-5 rounded-lg bg-black/10 flex items-center justify-center">
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <span>+ إضافة سيارة جديدة للمعرض</span>
                  <span className="text-[10px] font-bold opacity-75 bg-black/10 px-1.5 py-0.5 rounded mr-auto rtl:mr-auto rtl:ml-0 ltr:ml-auto ltr:mr-0">
                    فوري
                  </span>
                </button>

                {/* Section Title */}
                <div className="hidden md:flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-gray-400 px-1 pt-1">
                  <span>أقسام لوحة التحكم</span>
                  <Sliders className="w-3.5 h-3.5 text-gray-500" />
                </div>

                {/* Navigation Items (The 5 Buttons with Pro UI) */}
                <div className="flex md:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
                  
                  {/* Tab 1: Overview */}
                  <button
                    onClick={() => setActiveTab('overview')}
                    className={`group relative flex items-center justify-between w-full min-w-[200px] md:min-w-0 px-3.5 py-2.5 sm:py-3 rounded-xl text-xs font-bold transition-all duration-200 ${
                      activeTab === 'overview'
                        ? 'bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-amber-500/5 text-amber-300 font-black border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-amber-400 shadow-md shadow-amber-500/5'
                        : 'bg-gray-900/60 md:bg-transparent text-gray-400 hover:text-gray-200 hover:bg-gray-800/60 border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                        activeTab === 'overview'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-gray-800/80 text-gray-400 group-hover:bg-gray-700 group-hover:text-amber-300'
                      }`}>
                        <LayoutDashboard className="w-4 h-4" />
                      </div>
                      <div className="text-right rtl:text-right ltr:text-left">
                        <div className="font-bold text-xs">نظرة عامة والتحليلات</div>
                        <div className="hidden md:block text-[10px] text-gray-500 group-hover:text-gray-400 font-normal">
                          إحصائيات وقيمة المخزون
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 text-[10px] font-black rounded-full transition-colors shrink-0 ${
                      activeTab === 'overview'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-gray-800 text-gray-400'
                    }`}>
                      مباشر
                    </span>
                  </button>

                  {/* Tab 2: Inventory */}
                  <button
                    onClick={() => setActiveTab('inventory')}
                    className={`group relative flex items-center justify-between w-full min-w-[220px] md:min-w-0 px-3.5 py-2.5 sm:py-3 rounded-xl text-xs font-bold transition-all duration-200 ${
                      activeTab === 'inventory'
                        ? 'bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-amber-500/5 text-amber-300 font-black border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-amber-400 shadow-md shadow-amber-500/5'
                        : 'bg-gray-900/60 md:bg-transparent text-gray-400 hover:text-gray-200 hover:bg-gray-800/60 border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                        activeTab === 'inventory'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-gray-800/80 text-gray-400 group-hover:bg-gray-700 group-hover:text-amber-300'
                      }`}>
                        <CarIcon className="w-4 h-4" />
                      </div>
                      <div className="text-right rtl:text-right ltr:text-left">
                        <div className="font-bold text-xs">مخزون المعرض والسيارات</div>
                        <div className="hidden md:block text-[10px] text-gray-500 group-hover:text-gray-400 font-normal">
                          إدارة المركبات والأسعار
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 text-[10px] font-black rounded-full transition-colors shrink-0 ${
                      activeTab === 'inventory'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-gray-800 text-gray-300'
                    }`}>
                      {cars.length} سيارة
                    </span>
                  </button>

                  {/* Tab 3: Rentals & Bookings */}
                  <div className="space-y-1">
                    <button
                      onClick={() => setActiveTab('rentals')}
                      className={`group relative flex items-center justify-between w-full min-w-[230px] md:min-w-0 px-3.5 py-2.5 sm:py-3 rounded-xl text-xs font-bold transition-all duration-200 ${
                        activeTab === 'rentals'
                          ? 'bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-amber-500/5 text-amber-300 font-black border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-amber-400 shadow-md shadow-amber-500/5'
                          : 'bg-gray-900/60 md:bg-transparent text-gray-400 hover:text-gray-200 hover:bg-gray-800/60 border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                          activeTab === 'rentals'
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : 'bg-gray-800/80 text-gray-400 group-hover:bg-gray-700 group-hover:text-amber-300'
                        }`}>
                          <CalendarIcon className="w-4 h-4" />
                        </div>
                        <div className="text-right rtl:text-right ltr:text-left">
                          <div className="font-bold text-xs">حجوزات الكراء والتقويم</div>
                          <div className="hidden md:block text-[10px] text-gray-500 group-hover:text-gray-400 font-normal">
                            سجل الزبائن والتوفر المباشر
                          </div>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-black rounded-full transition-colors shrink-0 ${
                        activeTab === 'rentals'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-gray-800 text-gray-300'
                      }`}>
                        {allBookings.length} حجز
                      </span>
                    </button>

                    {/* Sub-items under Rentals in Sidebar */}
                    {activeTab === 'rentals' && (
                      <div className="hidden md:flex flex-col gap-1 pr-5 pl-2 py-1 mr-3 rtl:mr-3 ltr:ml-3 border-r-2 rtl:border-r-2 rtl:border-l-0 ltr:border-l-2 ltr:border-r-0 border-amber-500/30">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('rentals');
                            setRentalSubTab('calendar');
                          }}
                          className={`flex items-center justify-between py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                            rentalSubTab === 'calendar'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 font-black'
                              : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <CalendarCheck className="w-3.5 h-3.5" />
                            <span>تقويم وتوفر السيارات</span>
                          </span>
                          <span className="text-[9px] text-gray-500">{rentalCars.length}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('rentals');
                            setRentalSubTab('bookings_log');
                          }}
                          className={`flex items-center justify-between py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                            rentalSubTab === 'bookings_log'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 font-black'
                              : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <ClipboardList className="w-3.5 h-3.5" />
                            <span>سجل حجوزات الزبائن</span>
                          </span>
                          <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                            rentalSubTab === 'bookings_log' ? 'bg-amber-400 text-gray-950' : 'bg-amber-500/20 text-amber-300'
                          }`}>
                            {allBookings.length}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Tab 4: Services */}
                  <button
                    onClick={() => setActiveTab('services')}
                    className={`group relative flex items-center justify-between w-full min-w-[210px] md:min-w-0 px-3.5 py-2.5 sm:py-3 rounded-xl text-xs font-bold transition-all duration-200 ${
                      activeTab === 'services'
                        ? 'bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-amber-500/5 text-amber-300 font-black border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-amber-400 shadow-md shadow-amber-500/5'
                        : 'bg-gray-900/60 md:bg-transparent text-gray-400 hover:text-gray-200 hover:bg-gray-800/60 border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                        activeTab === 'services'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-gray-800/80 text-gray-400 group-hover:bg-gray-700 group-hover:text-amber-300'
                      }`}>
                        <Tag className="w-4 h-4" />
                      </div>
                      <div className="text-right rtl:text-right ltr:text-left">
                        <div className="font-bold text-xs">أنواع وخدمات المعرض</div>
                        <div className="hidden md:block text-[10px] text-gray-500 group-hover:text-gray-400 font-normal">
                          التصنيفات وبطاقات العرض
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 text-[10px] font-black rounded-full transition-colors shrink-0 ${
                      activeTab === 'services'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                        : 'bg-gray-800 text-gray-400'
                    }`}>
                      {cmsServiceTypes.length}
                    </span>
                  </button>

                  {/* Tab 4: Settings */}
                  <button
                    onClick={() => setActiveTab('settings')}
                    className={`group relative flex items-center justify-between w-full min-w-[200px] md:min-w-0 px-3.5 py-2.5 sm:py-3 rounded-xl text-xs font-bold transition-all duration-200 ${
                      activeTab === 'settings'
                        ? 'bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-amber-500/5 text-amber-300 font-black border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-amber-400 shadow-md shadow-amber-500/5'
                        : 'bg-gray-900/60 md:bg-transparent text-gray-400 hover:text-gray-200 hover:bg-gray-800/60 border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                        activeTab === 'settings'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-gray-800/80 text-gray-400 group-hover:bg-gray-700 group-hover:text-amber-300'
                      }`}>
                        <Settings className="w-4 h-4" />
                      </div>
                      <div className="text-right rtl:text-right ltr:text-left">
                        <div className="font-bold text-xs">إعدادات المعرض و CMS</div>
                        <div className="hidden md:block text-[10px] text-gray-500 group-hover:text-gray-400 font-normal">
                          الشعار، الخريطة والهاتف
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 text-[10px] font-black rounded-full transition-colors shrink-0 ${
                      activeTab === 'settings'
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                        : 'bg-gray-800 text-gray-400'
                    }`}>
                      CMS
                    </span>
                  </button>

                  {/* Tab 5: Security */}
                  <button
                    onClick={() => setActiveTab('security')}
                    className={`group relative flex items-center justify-between w-full min-w-[210px] md:min-w-0 px-3.5 py-2.5 sm:py-3 rounded-xl text-xs font-bold transition-all duration-200 ${
                      activeTab === 'security'
                        ? 'bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-amber-500/5 text-amber-300 font-black border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-amber-400 shadow-md shadow-amber-500/5'
                        : 'bg-gray-900/60 md:bg-transparent text-gray-400 hover:text-gray-200 hover:bg-gray-800/60 border-r-4 rtl:border-r-4 rtl:border-l-0 ltr:border-l-4 ltr:border-r-0 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                        activeTab === 'security'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-gray-800/80 text-gray-400 group-hover:bg-gray-700 group-hover:text-amber-300'
                      }`}>
                        <Lock className="w-4 h-4" />
                      </div>
                      <div className="text-right rtl:text-right ltr:text-left">
                        <div className="font-bold text-xs">الأمان وصلاحيات المشرف</div>
                        <div className="hidden md:block text-[10px] text-gray-500 group-hover:text-gray-400 font-normal">
                          تغيير الإيميل وكلمة السر
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 text-[10px] font-black rounded-full transition-colors shrink-0 ${
                      activeTab === 'security'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-gray-800 text-gray-400'
                    }`}>
                      Admin
                    </span>
                  </button>

                </div>

              </div>

            </aside>

            {/* Main Content Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#0E1217]">
              
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* Top Stats Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    
                    {/* Stat 1: Total Stock in Algeria */}
                    <div className="bg-gradient-to-br from-emerald-950/40 to-gray-900 border border-emerald-500/30 p-5 rounded-2xl">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-emerald-400">السيارات المتوفرة بالمعرض</span>
                        <CarIcon className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div className="text-3xl font-black text-white">{totalCars}</div>
                      <p className="text-[11px] text-gray-400 mt-1">متوفرة للتسليم الفوري في الشراقة 🇩🇿</p>
                    </div>

                    {/* Stat 2: Total Valuation */}
                    <div className="bg-gradient-to-br from-amber-950/40 to-gray-900 border border-amber-500/30 p-5 rounded-2xl">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-amber-400">القيمة التقديرية للمخزون</span>
                        <DollarSign className="w-5 h-5 text-amber-400" />
                      </div>
                      <div className="text-2xl font-black text-amber-400">
                        {new Intl.NumberFormat('fr-DZ', { maximumFractionDigits: 0 }).format(totalValuation)} د.ج
                      </div>
                      <p className="text-[11px] text-gray-400 mt-1">إجمالي أسعار السيارات المعروضة</p>
                    </div>

                    {/* Stat 3: Available Brands */}
                    <div className="bg-gradient-to-br from-blue-950/40 to-gray-900 border border-blue-500/30 p-5 rounded-2xl">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-blue-400">الماركات المتوفرة</span>
                        <Star className="w-5 h-5 text-blue-400" />
                      </div>
                      <div className="text-3xl font-black text-white">{brandsCount}</div>
                      <p className="text-[11px] text-gray-400 mt-1">Geely, Chery, Jetour, BYD وغيرها</p>
                    </div>

                  </div>

                  {/* Quick Action Banner */}
                  <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div>
                      <h4 className="text-base font-bold text-white mb-1">
                        إضافة سيارة جديدة متوفرة في الجزائر (تسليم فوري)
                      </h4>
                      <p className="text-xs text-gray-400">
                        يمكنك إضافة الصور، الأسعار، المواصفات التقنية وتحميل البطاقة الفنية (Fiche Technique) مباشرة.
                      </p>
                    </div>
                    <button
                      onClick={openAddModal}
                      className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-950 font-black text-xs shadow-lg shadow-amber-500/20 whitespace-nowrap"
                    >
                      + إضافة سيارة الآن
                    </button>
                  </div>

                  {/* Recent Inventory Preview */}
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                    <h4 className="text-sm font-bold text-white mb-4">أحدث السيارات في المخزون:</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {cars.slice(0, 3).map(car => (
                        <div key={car.id} className="bg-gray-950 border border-gray-800 rounded-xl p-3 flex gap-3 items-center">
                          <img
                            src={car.mainImage}
                            alt={car.model}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 object-cover rounded-lg shrink-0"
                          />
                          <div className="overflow-hidden">
                            <h5 className="text-xs font-bold text-white truncate">{car.brand} {car.model}</h5>
                            <span className="text-[11px] text-amber-400 font-bold block">{car.priceFormatted || `${car.priceDzd} د.ج`}</span>
                            <span className="text-[10px] text-emerald-400">🇩🇿 تسليم فوري</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* TAB 2: INVENTORY (ALGERIA SHOWROOM CARS) */}
              {activeTab === 'inventory' && (
                <div className="space-y-4 animate-fade-in">
                  
                  {/* Delete Success Alert Banner */}
                  {deleteSuccessMsg && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-fade-in">
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{deleteSuccessMsg}</span>
                    </div>
                  )}

                  {/* Search Bar */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-gray-900 p-3 rounded-xl border border-gray-800">
                    <div className="relative w-full sm:w-80">
                      <Search className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={adminSearch}
                        onChange={(e) => setAdminSearch(e.target.value)}
                        placeholder="ابحث بالماركة أو الموديل أو اللون..."
                        className="w-full bg-gray-950 border border-gray-800 rounded-xl pr-9 pl-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={openAddModal}
                        className="px-4 py-2 rounded-xl bg-amber-500 text-gray-950 text-xs font-black flex items-center gap-1.5 shadow-md hover:bg-amber-400 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إضافة سيارة</span>
                      </button>
                    </div>
                  </div>

                  {/* Inventory Desktop Table (md and up) */}
                  <div className="hidden md:block bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-gray-950 text-gray-400 font-bold border-b border-gray-800">
                          <tr>
                            <th className="p-3">السيارة</th>
                            <th className="p-3">الموديل والسنة</th>
                            <th className="p-3">السعر بالدينار</th>
                            <th className="p-3">الألوان</th>
                            <th className="p-3">الحالة</th>
                            <th className="p-3 text-center">إجراءات</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-800">
                          {filteredCars.map(car => (
                            <tr key={car.id} className="hover:bg-gray-800/50 transition-colors">
                              <td className="p-3">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={car.mainImage}
                                    alt={car.model}
                                    referrerPolicy="no-referrer"
                                    className="w-12 h-12 object-cover rounded-lg border border-gray-800 shrink-0"
                                  />
                                  <div>
                                    <div className="font-bold text-white">{car.brand}</div>
                                    <div className="text-[11px] text-gray-400">{car.fuelType} • {car.transmission}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="font-bold text-gray-200">{car.model}</div>
                                <div className="text-gray-400">{car.year} • {car.mileage}</div>
                              </td>
                              <td className="p-3">
                                <div className="font-black text-amber-400 text-sm">
                                  {new Intl.NumberFormat('fr-DZ').format(car.priceDzd)} د.ج
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="text-gray-300 text-[11px]">{car.exteriorColor || car.color}</div>
                                {car.interiorColor && (
                                  <div className="text-orange-400 text-[10px]">{car.interiorColor}</div>
                                )}
                              </td>
                              <td className="p-3">
                                {(() => {
                                  const stInfo = cmsServiceTypes.find(st => st.id === (car.serviceType || 'algeria_showroom'));
                                  const badgeText = stInfo?.badgeAr || stInfo?.nameAr || 'تسليم فوري';
                                  const icon = stInfo?.icon || '🚗';
                                  return (
                                    <span className="bg-amber-500/10 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded border border-amber-500/30 flex items-center gap-1 w-fit">
                                      <span>{icon}</span>
                                      <span>{badgeText}</span>
                                    </span>
                                  );
                                })()}
                              </td>
                              <td className="p-3">
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    onClick={() => openEditModal(car)}
                                    className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500 hover:text-gray-950 transition-colors"
                                    title="تعديل السيارة"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => setDeletingCar(car)}
                                    className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-colors"
                                    title="حذف السيارة"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Inventory Mobile Cards List (< md) */}
                  <div className="md:hidden space-y-3">
                    {filteredCars.length === 0 ? (
                      <div className="p-8 text-center text-gray-500 text-xs bg-gray-900 rounded-2xl border border-gray-800">
                        لا توجد سيارات مطابقة لبحثك
                      </div>
                    ) : (
                      filteredCars.map(car => {
                        const stInfo = cmsServiceTypes.find(st => st.id === (car.serviceType || 'algeria_showroom'));
                        const badgeText = stInfo?.badgeAr || stInfo?.nameAr || 'تسليم فوري بالجزائر';
                        const icon = stInfo?.icon || '🚗';

                        return (
                          <div
                            key={car.id}
                            className="bg-gray-900/90 border border-gray-800/90 rounded-2xl p-3.5 space-y-3 shadow-lg"
                          >
                            {/* Card Header: Thumbnail + Main info */}
                            <div className="flex items-start gap-3">
                              <img
                                src={car.mainImage}
                                alt={car.model}
                                referrerPolicy="no-referrer"
                                className="w-20 h-20 object-cover rounded-xl border border-gray-800 shrink-0 shadow-inner"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1.5 mb-1">
                                  <h4 className="font-extrabold text-sm text-white font-cairo truncate">
                                    {car.brand} {car.model}
                                  </h4>
                                  <span className="text-[10px] bg-amber-500/15 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30 shrink-0 font-bold flex items-center gap-1">
                                    <span>{icon}</span>
                                    <span className="truncate max-w-[90px]">{badgeText}</span>
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-400 mb-1.5">
                                  <span className="bg-gray-950 px-2 py-0.5 rounded border border-gray-800 text-gray-300 font-mono font-bold">
                                    {car.year}
                                  </span>
                                  <span className="bg-gray-950 px-2 py-0.5 rounded border border-gray-800">
                                    {car.fuelType}
                                  </span>
                                  <span className="bg-gray-950 px-2 py-0.5 rounded border border-gray-800">
                                    {car.transmission}
                                  </span>
                                </div>

                                <div className="text-sm font-black text-amber-400 font-cairo">
                                  {new Intl.NumberFormat('fr-DZ').format(car.priceDzd)} <span className="text-[11px] font-normal text-amber-300/80">د.ج</span>
                                </div>
                              </div>
                            </div>

                            {/* Colors & Mileage Row */}
                            <div className="flex items-center justify-between text-[11px] bg-gray-950/80 px-3 py-2 rounded-xl border border-gray-800/80">
                              <div className="flex items-center gap-2 text-gray-300">
                                <span className="text-gray-500 text-[10px]">اللون:</span>
                                <span className="font-semibold">{car.exteriorColor || car.color}</span>
                                {car.interiorColor && (
                                  <span className="text-orange-400 text-[10px]">({car.interiorColor})</span>
                                )}
                              </div>
                              <div className="text-gray-400 font-mono text-[10px]">
                                {car.mileage || '0 كم'}
                              </div>
                            </div>

                            {/* Action Buttons for Mobile */}
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <button
                                onClick={() => openEditModal(car)}
                                className="w-full py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 active:bg-amber-500 text-amber-300 active:text-gray-950 border border-amber-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>تعديل السيارة</span>
                              </button>
                              <button
                                onClick={() => setDeletingCar(car)}
                                className="w-full py-2.5 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 active:bg-red-500 text-red-400 active:text-white border border-red-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>حذف من المخزون</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                </div>
              )}

              {/* TAB: RENTALS & AVAILABILITY CALENDAR */}
              {activeTab === 'rentals' && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* Alert Message */}
                  {bookingSuccessMsg && (
                    <div className="p-4 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-fade-in">
                      <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                      <span>{bookingSuccessMsg}</span>
                    </div>
                  )}

                  {/* Header & Quick Action */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-900 border border-gray-800 p-5 rounded-2xl">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">📅</span>
                        <h3 className="font-extrabold text-base sm:text-lg text-white font-cairo">
                          حجوزات الكراء والتقويم (Rental Bookings & Calendar)
                        </h3>
                      </div>
                      <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                        سجل حجوزات الزبائن (الاسم ورقم الهاتف والتواريخ) وإدارة توفر سيارات الكراء والتقويم المباشر.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleOpenAddBooking()}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-950 font-black text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-transform hover:scale-105"
                      >
                        <Plus className="w-4 h-4" />
                        <span>+ تسجيل حجز زبون جديد (اتصال هاتفي)</span>
                      </button>
                    </div>
                  </div>

                  {/* Privacy Notice Banner */}
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 flex items-start gap-3 text-xs text-amber-300">
                    <Shield className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-400">🔒 خصوصية بيانات الزبائن:</span> معلومات الحجز المسجلة هنا (اسم الزبون، رقم هاتفه، الأسعار المتفق عليها) تظهر حصرياً لصاحب المعرض في هذه اللوحة الإدارية، بينما يرى الزوار في الموقع العام أيام الحجز باللون الأحمر دون أي تفاصيل شخصية.
                    </div>
                  </div>

                  {/* 4 Analytics KPI Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-gray-400 font-bold block">إجمالي الحجوزات</span>
                        <span className="text-2xl font-black text-white font-cairo mt-1 block">{allBookings.length}</span>
                        <span className="text-[10px] text-gray-500">حجز مسجل بالكامل</span>
                      </div>
                      <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                        <CalendarCheck className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-gray-400 font-bold block">الحجوزات المؤكدة والنشطة</span>
                        <span className="text-2xl font-black text-emerald-400 font-cairo mt-1 block">{activeBookings.length}</span>
                        <span className="text-[10px] text-emerald-500/80">حجوزات جارية وقادمة</span>
                      </div>
                      <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                        <CheckCheck className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-gray-400 font-bold block">أسطول سيارات الكراء</span>
                        <span className="text-2xl font-black text-amber-400 font-cairo mt-1 block">{rentalCars.length}</span>
                        <span className="text-[10px] text-amber-500/80">سيارة كراء متاحة بالمعرض</span>
                      </div>
                      <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                        <CarIcon className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-gray-400 font-bold block">إجمالي إيرادات الكراء</span>
                        <span className="text-xl font-black text-yellow-400 font-cairo mt-1 block truncate">
                          {new Intl.NumberFormat('fr-DZ').format(totalRentalRevenue)} د.ج
                        </span>
                        <span className="text-[10px] text-gray-500">من الحجوزات المسجلة</span>
                      </div>
                      <div className="w-11 h-11 rounded-xl bg-yellow-500/15 border border-yellow-500/30 flex items-center justify-center text-yellow-400">
                        <DollarSign className="w-5 h-5" />
                      </div>
                    </div>
                  </div>

                  {/* SUB-TABS NAVIGATION SWITCHER */}
                  <div className="bg-gray-900/90 border border-gray-800 p-1.5 rounded-2xl flex flex-col sm:flex-row items-stretch gap-2 shadow-lg">
                    <button
                      type="button"
                      onClick={() => setRentalSubTab('calendar')}
                      className={`flex-1 flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl text-xs font-bold transition-all ${
                        rentalSubTab === 'calendar'
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 shadow-md shadow-amber-500/20 font-black scale-[1.01]'
                          : 'text-gray-400 hover:text-white hover:bg-gray-800/70'
                      }`}
                    >
                      <CalendarCheck className="w-4 h-4 shrink-0" />
                      <span>📅 تقويم وجدول توفر سيارات الكراء (Live Calendar)</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        rentalSubTab === 'calendar' ? 'bg-black/20 text-gray-950' : 'bg-gray-800 text-gray-400'
                      }`}>
                        {rentalCars.length} سيارة
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRentalSubTab('bookings_log')}
                      className={`flex-1 flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl text-xs font-bold transition-all ${
                        rentalSubTab === 'bookings_log'
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-950 shadow-md shadow-amber-500/20 font-black scale-[1.01]'
                          : 'text-gray-400 hover:text-white hover:bg-gray-800/70'
                      }`}
                    >
                      <ClipboardList className="w-4 h-4 shrink-0" />
                      <span>📋 سجل حجوزات الزبائن وتفاصيل الاتصال (Bookings Log)</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                        rentalSubTab === 'bookings_log' ? 'bg-black/20 text-gray-950' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}>
                        {allBookings.length} حجز
                      </span>
                    </button>
                  </div>

                  {/* SUBTAB 1: LIVE AVAILABILITY CALENDAR INSPECTOR PER VEHICLE */}
                  {rentalSubTab === 'calendar' && (
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4 animate-fade-in">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-800 pb-4">
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="w-5 h-5 text-amber-400" />
                          <div>
                            <h4 className="font-bold text-sm text-white font-cairo">
                              تقويم توفر وحجز السيارات (Live Availability Calendar)
                            </h4>
                            <p className="text-[11px] text-gray-400">
                              انقر على أي يوم لحجبه أو تحريره، أو انقر على الأيام المحجوزة لعرض بيانات الزبون
                            </p>
                          </div>
                        </div>

                        {/* Car Selector for Calendar */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400 font-bold shrink-0">اختر السيارة:</span>
                          <select
                            value={selectedCalendarCarId || (rentalCars[0]?.id || '')}
                            onChange={(e) => setSelectedCalendarCarId(e.target.value)}
                            className="bg-gray-950 border border-gray-700 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:border-amber-400 max-w-xs truncate"
                          >
                            {rentalCars.map(c => (
                              <option key={c.id} value={c.id}>
                                {c.brand} {c.model} ({c.year}) - {c.rentalBookings?.length || 0} حجز
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Render Selected Car Calendar in Admin Mode */}
                      {(() => {
                        const currentCalCar = cars.find(c => c.id === (selectedCalendarCarId || rentalCars[0]?.id)) || rentalCars[0];
                        if (!currentCalCar) {
                          return (
                            <div className="p-8 text-center text-gray-500 text-xs">
                              لا توجد سيارات كراء مضافة في المعرض حالياً. يمكنك تغيير نوع أي سيارة إلى "كراء وتأجير السيارات".
                            </div>
                          );
                        }

                        return (
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                            {/* Calendar Box */}
                            <div className="lg:col-span-2">
                              <RentalAvailabilityCalendar
                                car={currentCalCar}
                                isAdminMode={true}
                                onToggleDateAdmin={(dateStr) => handleToggleAdminDateAvailability(currentCalCar.id, dateStr)}
                              />
                            </div>

                            {/* Car Quick Info & Actions Side Card */}
                            <div className="bg-gray-950 border border-gray-800 rounded-2xl p-4 space-y-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={currentCalCar.mainImage}
                                  alt={currentCalCar.model}
                                  referrerPolicy="no-referrer"
                                  className="w-16 h-16 object-cover rounded-xl border border-gray-800 shrink-0"
                                />
                                <div className="overflow-hidden">
                                  <h5 className="font-bold text-white text-sm truncate">{currentCalCar.brand} {currentCalCar.model}</h5>
                                  <div className="text-amber-400 font-bold text-xs mt-0.5">
                                    {currentCalCar.rentalPriceWithoutDriver ? `${new Intl.NumberFormat('fr-DZ').format(currentCalCar.rentalPriceWithoutDriver)} د.ج / يوم` : 'حسب الطلب'}
                                  </div>
                                  <span className="text-[10px] text-gray-400 block mt-0.5">
                                    الحد الأدنى: {currentCalCar.rentalMinDays || 3} أيام
                                  </span>
                                </div>
                              </div>

                              <div className="space-y-2 text-xs border-t border-gray-800/80 pt-3">
                                <div className="flex justify-between text-gray-400">
                                  <span>الأيام المحجوزة بالتقويم:</span>
                                  <span className="font-bold text-red-400">{currentCalCar.rentalUnavailableDates?.length || 0} يوم</span>
                                </div>
                                <div className="flex justify-between text-gray-400">
                                  <span>عدد الزبائن المسجلين:</span>
                                  <span className="font-bold text-white">{currentCalCar.rentalBookings?.length || 0} زبون</span>
                                </div>
                                <div className="flex justify-between text-gray-400">
                                  <span>شروط الإيجار:</span>
                                  <span className="text-gray-300 text-[11px] truncate max-w-[150px]">{currentCalCar.rentalConditionsAr || 'شروط قياسية'}</span>
                                </div>
                              </div>

                              <div className="pt-2 flex flex-col gap-2">
                                <button
                                  onClick={() => handleOpenAddBooking(currentCalCar.id)}
                                  className="w-full py-2 px-3 bg-amber-500 hover:bg-amber-600 text-gray-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-sm shadow-amber-500/20"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>+ تسجيل حجز جديد لهذه السيارة</span>
                                </button>
                                <button
                                  onClick={() => openEditModal(currentCalCar)}
                                  className="w-full py-2 px-3 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>تعديل إعدادات السيارة وأسعارها</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* SUBTAB 2: CLIENT RESERVATIONS LOG & CONTACT DETAILS */}
                  {rentalSubTab === 'bookings_log' && (
                    <div className="space-y-4 animate-fade-in">
                      {/* FILTER AND SEARCH BAR FOR CLIENT BOOKINGS */}
                      <div className="bg-gray-900 border border-gray-800 p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-3">
                        {/* Search Input */}
                        <div className="relative w-full md:w-80">
                          <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={rentalSearchQuery}
                            onChange={(e) => setRentalSearchQuery(e.target.value)}
                            placeholder="ابحث باسم الزبون، رقم الهاتف، أو السيارة..."
                            className="w-full bg-gray-950 border border-gray-800 rounded-xl pr-9 pl-4 py-2 text-xs text-white focus:border-amber-400"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                          {/* Car Filter */}
                          <select
                            value={rentalFilterCarId}
                            onChange={(e) => setRentalFilterCarId(e.target.value)}
                            className="bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-300 focus:border-amber-400"
                          >
                            <option value="all">جميع السيارات ({rentalCars.length})</option>
                            {rentalCars.map(c => (
                              <option key={c.id} value={c.id}>{c.brand} {c.model}</option>
                            ))}
                          </select>

                          {/* Status Filter */}
                          <select
                            value={rentalStatusFilter}
                            onChange={(e) => setRentalStatusFilter(e.target.value)}
                            className="bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-300 focus:border-amber-400"
                          >
                            <option value="all">جميع الحالات ({allBookings.length})</option>
                            <option value="confirmed">مؤكد (Confirmed)</option>
                            <option value="active">جاري الآن (Active)</option>
                            <option value="completed">مكتمل (Completed)</option>
                            <option value="cancelled">ملغى (Cancelled)</option>
                          </select>
                        </div>
                      </div>

                      {/* CLIENT RESERVATIONS LIST & TABLE */}
                      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
                        <div className="px-5 py-4 bg-gray-950/80 border-b border-gray-800 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-amber-400" />
                            <h4 className="font-bold text-white text-xs sm:text-sm font-cairo">
                              سجل حجوزات الزبائن وتفاصيل الاتصال ({filteredBookings.length})
                            </h4>
                          </div>
                          <span className="text-[11px] text-gray-400">
                            {filteredBookings.length} من {allBookings.length} حجز
                          </span>
                        </div>

                        {filteredBookings.length === 0 ? (
                          <div className="p-12 text-center text-gray-500 space-y-3">
                            <div className="w-12 h-12 rounded-2xl bg-gray-950 border border-gray-800 flex items-center justify-center mx-auto text-amber-400">
                              <CalendarCheck className="w-6 h-6" />
                            </div>
                            <p className="text-xs font-bold text-gray-400 font-cairo">
                              {rentalSearchQuery || rentalFilterCarId !== 'all' || rentalStatusFilter !== 'all'
                                ? 'لا توجد حجوزات مطابقة للفلاتر والبحث الحالي'
                                : 'لا توجد حجوزات زبائن مسجلة حتى الآن'}
                            </p>
                            <p className="text-[11px] text-gray-500 max-w-md mx-auto">
                              عندما يتصل بك زبون لحجز سيارة كراء، انقر على زر "تسجيل حجز جديد" لتسجيل اسمه ورقمه وتواريخ الحجز، ليتم حجب الأيام تلقائياً في التقويم.
                            </p>
                            <button
                              onClick={() => handleOpenAddBooking()}
                              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-gray-950 font-bold text-xs rounded-xl inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>+ تسجيل أول حجز الآن</span>
                            </button>
                          </div>
                        ) : (
                          <>
                            {/* Desktop Table (md and up) */}
                            <div className="hidden md:block overflow-x-auto">
                              <table className="w-full text-right text-xs">
                                <thead className="bg-gray-950 text-gray-400 text-[11px] uppercase font-bold border-b border-gray-800">
                                  <tr>
                                    <th className="p-3.5">الزبون ورقم الهاتف</th>
                                    <th className="p-3.5">السيارة المحجوزة</th>
                                    <th className="p-3.5">فترة وتواريخ الإيجار</th>
                                    <th className="p-3.5">نوع الكراء والسعر</th>
                                    <th className="p-3.5">الحالة</th>
                                    <th className="p-3.5">ملاحظات</th>
                                    <th className="p-3.5 text-center">إجراءات</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-800/60">
                                  {filteredBookings.map(({ booking, car }) => {
                                    const daysCount = calculateDays(booking.startDate, booking.endDate);
                                    const cleanPhone = booking.clientPhone.replace(/\s+/g, '');
                                    const isWa = cleanPhone.startsWith('+') ? cleanPhone.slice(1) : cleanPhone.startsWith('0') ? `213${cleanPhone.slice(1)}` : cleanPhone;

                                    return (
                                      <tr key={booking.id} className="hover:bg-gray-800/40 transition-colors">
                                        {/* Client info with Phone and WhatsApp actions */}
                                        <td className="p-3.5">
                                          <div className="font-bold text-white text-sm font-cairo">
                                            {booking.clientName}
                                          </div>
                                          <div className="flex items-center gap-2 mt-1">
                                            <span className="text-gray-300 font-mono text-xs">{booking.clientPhone}</span>
                                            <a
                                              href={`https://wa.me/${isWa}?text=${encodeURIComponent(`مرحباً أخي ${booking.clientName}، بخصوص حجز سيارة ${car.brand} ${car.model} في صالة العرض...`)}`}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="p-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500 hover:text-gray-950 transition-colors"
                                              title="مراسلة عبر واتساب"
                                            >
                                              <MessageCircle className="w-3.5 h-3.5" />
                                            </a>
                                            <a
                                              href={`tel:${booking.clientPhone}`}
                                              className="p-1 rounded-lg bg-blue-500/15 text-blue-400 hover:bg-blue-500 hover:text-white transition-colors"
                                              title="اتصال هاتفي مباشر"
                                            >
                                              <PhoneCall className="w-3.5 h-3.5" />
                                            </a>
                                          </div>
                                        </td>

                                        {/* Car Info */}
                                        <td className="p-3.5">
                                          <div className="flex items-center gap-2.5">
                                            <img
                                              src={car.mainImage}
                                              alt={car.model}
                                              referrerPolicy="no-referrer"
                                              className="w-10 h-10 object-cover rounded-lg border border-gray-800 shrink-0"
                                            />
                                            <div>
                                              <div className="font-bold text-gray-200">{car.brand} {car.model}</div>
                                              <div className="text-[10px] text-gray-400">{car.year}</div>
                                            </div>
                                          </div>
                                        </td>

                                        {/* Rental Dates & Days */}
                                        <td className="p-3.5">
                                          <div className="font-mono text-xs text-amber-300 font-bold">
                                            {booking.startDate} ⬅ {booking.endDate}
                                          </div>
                                          <span className="text-[10px] bg-gray-800 text-gray-300 px-2 py-0.5 rounded-full mt-1 inline-block">
                                            {daysCount} {daysCount === 1 ? 'يوم' : daysCount === 2 ? 'يومان' : 'أيام'}
                                          </span>
                                        </td>

                                        {/* Mode and Price */}
                                        <td className="p-3.5">
                                          <div className="font-black text-white text-xs font-cairo">
                                            {new Intl.NumberFormat('fr-DZ').format(booking.totalPrice)} د.ج
                                          </div>
                                          <span className="text-[10px] text-gray-400 block">
                                            {booking.rentalMode === 'with_driver' ? 'مع سائق خاص' : 'بدون سائق (ذاتي)'}
                                          </span>
                                        </td>

                                        {/* Status badge */}
                                        <td className="p-3.5">
                                          {booking.status === 'confirmed' && (
                                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                                              مؤكد (Confirmed)
                                            </span>
                                          )}
                                          {booking.status === 'active' && (
                                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                              جاري الآن (Active)
                                            </span>
                                          )}
                                          {booking.status === 'completed' && (
                                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-800 text-gray-300 border border-gray-700">
                                              مكتمل (Completed)
                                            </span>
                                          )}
                                          {booking.status === 'cancelled' && (
                                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-500/15 text-red-400 border border-red-500/30">
                                              ملغى (Cancelled)
                                            </span>
                                          )}
                                        </td>

                                        {/* Notes */}
                                        <td className="p-3.5 max-w-xs">
                                          <p className="text-[11px] text-gray-400 truncate" title={booking.notes || ''}>
                                            {booking.notes || '-'}
                                          </p>
                                        </td>

                                        {/* Actions */}
                                        <td className="p-3.5 text-center">
                                          <div className="flex items-center justify-center gap-1.5">
                                            <button
                                              onClick={() => handleOpenEditBooking(booking)}
                                              className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500 hover:text-gray-950 transition-colors"
                                              title="تعديل الحجز"
                                            >
                                              <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              onClick={() => handleOpenDeleteBookingModal(booking, car)}
                                              className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-colors"
                                              title="إلغاء / حذف الحجز"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* Mobile Bookings Cards (< md) */}
                            <div className="md:hidden p-3 space-y-3">
                              {filteredBookings.map(({ booking, car }) => {
                                const daysCount = calculateDays(booking.startDate, booking.endDate);
                                const cleanPhone = booking.clientPhone.replace(/\s+/g, '');
                                const isWa = cleanPhone.startsWith('+') ? cleanPhone.slice(1) : cleanPhone.startsWith('0') ? `213${cleanPhone.slice(1)}` : cleanPhone;

                                return (
                                  <div
                                    key={booking.id}
                                    className="bg-gray-950 border border-gray-800 rounded-xl p-3.5 space-y-3 shadow-md"
                                  >
                                    {/* Top Row: Client & Status */}
                                    <div className="flex items-center justify-between gap-2">
                                      <div>
                                        <h5 className="font-extrabold text-sm text-white font-cairo">
                                          {booking.clientName}
                                        </h5>
                                        <div className="flex items-center gap-2 mt-1">
                                          <span className="text-gray-300 font-mono text-xs">{booking.clientPhone}</span>
                                          <a
                                            href={`https://wa.me/${isWa}?text=${encodeURIComponent(`مرحباً أخي ${booking.clientName}، بخصوص حجز سيارة ${car.brand} ${car.model}...`)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-1 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-gray-950"
                                            title="واتساب"
                                          >
                                            <MessageCircle className="w-3.5 h-3.5" />
                                          </a>
                                          <a
                                            href={`tel:${booking.clientPhone}`}
                                            className="p-1 rounded-lg bg-blue-500/20 text-blue-400 hover:bg-blue-500 hover:text-white"
                                            title="اتصال"
                                          >
                                            <PhoneCall className="w-3.5 h-3.5" />
                                          </a>
                                        </div>
                                      </div>

                                      <div>
                                        {booking.status === 'confirmed' && (
                                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                                            مؤكد
                                          </span>
                                        )}
                                        {booking.status === 'active' && (
                                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                            جاري
                                          </span>
                                        )}
                                        {booking.status === 'completed' && (
                                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-800 text-gray-300">
                                            مكتمل
                                          </span>
                                        )}
                                        {booking.status === 'cancelled' && (
                                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/15 text-red-400 border border-red-500/30">
                                            ملغى
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Car Info Bar */}
                                    <div className="flex items-center gap-2.5 bg-gray-900/90 p-2 rounded-lg border border-gray-800">
                                      <img
                                        src={car.mainImage}
                                        alt={car.model}
                                        referrerPolicy="no-referrer"
                                        className="w-10 h-10 object-cover rounded-md border border-gray-800 shrink-0"
                                      />
                                      <div className="overflow-hidden flex-1">
                                        <div className="font-bold text-xs text-white truncate">{car.brand} {car.model}</div>
                                        <div className="text-[10px] text-amber-400">{booking.rentalMode === 'with_driver' ? 'سائق خاص' : 'بدون سائق'}</div>
                                      </div>
                                      <div className="text-left font-black text-amber-400 text-xs font-mono">
                                        {new Intl.NumberFormat('fr-DZ').format(booking.totalPrice)} د.ج
                                      </div>
                                    </div>

                                    {/* Rental Period */}
                                    <div className="flex items-center justify-between text-[11px] bg-gray-900/50 px-2.5 py-1.5 rounded-lg border border-gray-800/80 font-mono text-gray-300">
                                      <span>📅 {booking.startDate} ⬅ {booking.endDate}</span>
                                      <span className="text-amber-400 font-bold">({daysCount} {daysCount === 1 ? 'يوم' : daysCount === 2 ? 'يومان' : 'أيام'})</span>
                                    </div>

                                    {booking.notes && (
                                      <p className="text-[10px] text-gray-400 bg-gray-900/40 p-2 rounded border border-gray-800/50">
                                        📝 {booking.notes}
                                      </p>
                                    )}

                                    {/* Mobile Actions */}
                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                      <button
                                        onClick={() => handleOpenEditBooking(booking)}
                                        className="w-full py-2 px-3 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center justify-center gap-1"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                        <span>تعديل الحجز</span>
                                      </button>
                                      <button
                                        onClick={() => handleOpenDeleteBookingModal(booking, car)}
                                        className="w-full py-2 px-3 rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 text-xs font-bold flex items-center justify-center gap-1"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>حذف الحجز</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                </div>
              )}
              {activeTab === 'services' && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* Alert Message */}
                  {serviceSuccessMsg && (
                    <div className="p-4 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                      <span>{serviceSuccessMsg}</span>
                    </div>
                  )}

                  {/* Header & Quick Action */}
                  <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Tag className="w-5 h-5 text-amber-400" />
                        <h4 className="text-base font-bold text-white font-cairo">
                          أنواع الخدمات والأصناف (Service Types & Categories)
                        </h4>
                      </div>
                      <p className="text-xs text-gray-400 leading-relaxed max-w-2xl">
                        يمكنك إضافة أصناف وخدمات جديدة للمعرض مثل: <strong>سيارات في الصين جاهزة للاستيراد</strong>، <strong>كراء وتأجير السيارات</strong>، <strong>دراجات نارية وسكوتر</strong>، أو أي خدمة جديدة.
                        <br />
                        <span className="text-amber-400 font-semibold">ملاحظة ذكية:</span> الصنف المضاف لن يظهر للزوار في واجهة المعرض الرئيسية إلا إذا كان يحتوي على منتجات/سيارات معروضة بالفعل.
                      </p>
                    </div>

                    <button
                      onClick={handleOpenAddService}
                      className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-950 font-black text-xs shadow-lg shadow-amber-500/20 whitespace-nowrap flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ إضافة نوع أو خدمة جديدة</span>
                    </button>
                  </div>

                  {/* Service Types Cards List */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {cmsServiceTypes.map(st => {
                      const linkedCount = cars.filter(c => (c.serviceType || 'algeria_showroom') === st.id).length;
                      const isEnabled = st.enabled !== false;
                      const isBase = st.id === 'algeria_showroom';

                      return (
                        <div
                          key={st.id}
                          className={`bg-gray-900 border rounded-2xl p-5 transition-all flex flex-col justify-between ${
                            isEnabled ? 'border-gray-800 hover:border-gray-700' : 'border-gray-800/50 opacity-60'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-3 mb-3">
                              <div className="flex items-center gap-3">
                                <span className="text-2xl w-10 h-10 rounded-xl bg-gray-950 border border-gray-800 flex items-center justify-center shadow-inner">
                                  {st.icon || '🏷️'}
                                </span>
                                <div>
                                  <h5 className="font-bold text-white text-sm font-cairo flex items-center gap-2">
                                    <span>{st.nameAr}</span>
                                    {isBase && (
                                      <span className="text-[10px] bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded border border-amber-500/30">
                                        افتراضي
                                      </span>
                                    )}
                                  </h5>
                                  <span className="text-[11px] text-gray-400">ID: {st.id}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                    linkedCount > 0
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                      : 'bg-gray-800 text-gray-400 border-gray-700'
                                  }`}
                                >
                                  {linkedCount} {linkedCount === 1 ? 'منتج' : 'منتجات'}
                                </span>
                              </div>
                            </div>

                            <div className="space-y-2 py-2 border-t border-b border-gray-800/80 my-3 text-xs">
                              <div className="flex justify-between text-gray-400">
                                <span>شارة العرض (Badge):</span>
                                <span className="font-bold text-amber-400 bg-gray-950 px-2 py-0.5 rounded border border-gray-800">
                                  {st.badgeAr || st.nameAr}
                                </span>
                              </div>
                              {st.descriptionAr && (
                                <p className="text-[11px] text-gray-400 leading-relaxed pt-1">
                                  {st.descriptionAr}
                                </p>
                              )}
                              <div className="text-[11px] text-gray-500 flex items-center gap-3 pt-1">
                                <span>FR: {st.nameFr || '-'}</span>
                                <span>EN: {st.nameEn || '-'}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2">
                            <button
                              onClick={() => handleToggleServiceType(st.id)}
                              className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-all ${
                                isEnabled
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                                  : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'
                              }`}
                            >
                              {isEnabled ? '✓ الصنف مفعّل' : '✕ الصنف معطّل'}
                            </button>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleOpenEditService(st)}
                                className="p-2 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500 hover:text-gray-950 transition-colors text-xs font-bold flex items-center gap-1"
                                title="تعديل بيانات الصنف"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>تعديل</span>
                              </button>

                              {!isBase && (
                                <button
                                  onClick={() => handleDeleteServiceType(st.id)}
                                  className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-colors text-xs font-bold flex items-center gap-1"
                                  title="حذف هذا الصنف"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>حذف</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add / Edit Service Inline / Modal Form */}
                  {isAddingService && (
                    <div className="bg-gray-950 border-2 border-amber-500/40 rounded-2xl p-6 shadow-2xl space-y-4 animate-fade-in">
                      <div className="flex items-center justify-between border-b border-gray-800 pb-3">
                        <h4 className="text-sm font-black text-amber-400 font-cairo flex items-center gap-2">
                          <Tag className="w-4 h-4" />
                          <span>{editingServiceId ? 'تعديل نوع الخدمة / الصنف' : 'إضافة نوع خدمة جديد (مثال: دراجات، كراء، استيراد من الصين)'}</span>
                        </h4>
                        <button
                          onClick={() => setIsAddingService(false)}
                          className="p-1 rounded bg-gray-900 text-gray-400 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <form onSubmit={handleSaveServiceForm} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-gray-300 mb-1">الاسم بالعربية (Name Arabic) *</label>
                            <input
                              type="text"
                              value={serviceFormNameAr}
                              onChange={(e) => setServiceFormNameAr(e.target.value)}
                              placeholder="مثال: سيارات جاهزة في الصين للاستيراد"
                              required
                              className="w-full bg-gray-900 border border-gray-800 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-gray-300 mb-1">الشارة بالعربية (Badge Text) *</label>
                            <input
                              type="text"
                              value={serviceFormBadgeAr}
                              onChange={(e) => setServiceFormBadgeAr(e.target.value)}
                              placeholder="مثال: جاهزة للاستيراد 🇨🇳 أو كراء وتأجير 🔑"
                              className="w-full bg-gray-900 border border-gray-800 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-gray-300 mb-1">أيقونة الصنف (Emoji Icon)</label>
                            <div className="flex gap-2 items-center">
                              <input
                                type="text"
                                value={serviceFormIcon}
                                onChange={(e) => setServiceFormIcon(e.target.value)}
                                placeholder="🇨🇳, 🇩🇿, 🔑, 🏍️, 🚚, ⚡"
                                className="w-20 text-center text-lg bg-gray-900 border border-gray-800 focus:border-amber-500 rounded-xl px-2 py-1.5 text-white"
                              />
                              <div className="flex gap-1 overflow-x-auto text-base">
                                {['🇩🇿', '🇨🇳', '🔑', '🏍️', '🚚', '⚡', '🏎️', '🛠️'].map(emoji => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => setServiceFormIcon(emoji)}
                                    className="p-1 rounded hover:bg-gray-800"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-gray-300 mb-1">الاسم بالفرنسية (Name French)</label>
                            <input
                              type="text"
                              value={serviceFormNameFr}
                              onChange={(e) => setServiceFormNameFr(e.target.value)}
                              placeholder="Ex: Voitures en Chine (Importation)"
                              className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-gray-300 mb-1">الاسم بالإنجليزية (Name English)</label>
                            <input
                              type="text"
                              value={serviceFormNameEn}
                              onChange={(e) => setServiceFormNameEn(e.target.value)}
                              placeholder="Ex: China Ready to Import"
                              className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-gray-300 mb-1">معرّف الصنف (ID Slug)</label>
                            <input
                              type="text"
                              value={serviceFormId}
                              onChange={(e) => setServiceFormId(e.target.value)}
                              placeholder="china_import"
                              disabled={!!editingServiceId}
                              className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-400 disabled:opacity-60"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-gray-300 mb-1">وصف مختصر للخدمة (Description)</label>
                          <textarea
                            value={serviceFormDescAr}
                            onChange={(e) => setServiceFormDescAr(e.target.value)}
                            placeholder="اكتب نبذة مختصرة تظهر للزبائن عند تصفح هذا القسم..."
                            rows={2}
                            className="w-full bg-gray-900 border border-gray-800 rounded-xl p-2.5 text-xs text-white"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => setIsAddingService(false)}
                            className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold"
                          >
                            إلغاء
                          </button>
                          <button
                            type="submit"
                            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-gray-950 font-black text-xs shadow-lg shadow-amber-500/20"
                          >
                            {editingServiceId ? 'حفظ تعديلات الصنف' : 'إضافة وحفظ الصنف'}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                </div>
              )}

              {/* TAB 3: SHOWROOM CMS SETTINGS */}
              {activeTab === 'settings' && (
                <form onSubmit={handleSaveCmsSettings} className="space-y-6 animate-fade-in">
                  
                  {cmsSaveSuccess && (
                    <div className="p-4 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-emerald-400" />
                      <span>تم حفظ وتحديث إعدادات المعرض و CMS بنجاح!</span>
                    </div>
                  )}

                  <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
                    <h4 className="text-sm font-bold text-amber-400 border-b border-gray-800 pb-3 flex items-center gap-2">
                      <Settings className="w-4 h-4" />
                      <span>بيانات وهوية المعرض (Showroom Info)</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1">اسم المعرض (Showroom Name)</label>
                        <input
                          type="text"
                          value={cmsName}
                          onChange={(e) => setCmsName(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1.5">شعار المعرض (Showroom Logo)</label>
                        <div className="flex items-center gap-3">
                          <label className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-bold cursor-pointer border border-gray-700 flex items-center gap-2 transition-colors">
                            <Upload className="w-4 h-4 text-amber-400" />
                            <span>اختيار ملف الشعار من جهازك</span>
                            <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                          </label>
                          {cmsLogoUrl && (
                            <div className="flex items-center gap-2 bg-gray-950 p-1.5 px-3 rounded-xl border border-gray-800">
                              <img
                                src={cmsLogoUrl}
                                alt="Logo Preview"
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 object-contain rounded"
                              />
                              <span className="text-[11px] text-gray-400 font-medium">الشعار الحالي</span>
                              <button
                                type="button"
                                onClick={() => setCmsLogoUrl('')}
                                className="text-red-400 hover:text-red-300 p-1 rounded hover:bg-red-500/10 transition-colors"
                                title="إلغاء الشعار"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-gray-300 mb-1">
                          النص الفرعي للشعار في أعلى الموقع (Header Tagline / Subtitle)
                        </label>
                        <input
                          type="text"
                          value={cmsTagline}
                          onChange={(e) => setCmsTagline(e.target.value)}
                          placeholder="صالة العرض بعنابة (الشط) - تسليم فوري 🇩🇿"
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-amber-400 focus:outline-none"
                        />
                        <p className="text-[10px] text-gray-500 mt-1">
                          💡 هذا النص يظهر تحت اسم المعرض في شريط التنقل العلوي للموقع (Header).
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1">الهاتف الأول للتواصل</label>
                        <input
                          type="text"
                          value={cmsPhone1}
                          onChange={(e) => setCmsPhone1(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1">الهاتف الثاني للتواصل</label>
                        <input
                          type="text"
                          value={cmsPhone2}
                          onChange={(e) => setCmsPhone2(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1">رقم الواتساب الرسمي (صيغة دولية)</label>
                        <input
                          type="text"
                          value={cmsWhatsapp}
                          onChange={(e) => setCmsWhatsapp(e.target.value)}
                          placeholder="+213550123456"
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1">البريد الإلكتروني العام للمعرض</label>
                        <input
                          type="email"
                          value={cmsEmail}
                          onChange={(e) => setCmsEmail(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-gray-300 mb-1">عنوان المعرض (بالعربية)</label>
                        <input
                          type="text"
                          value={cmsAddressAr}
                          onChange={(e) => setCmsAddressAr(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-gray-300 mb-1">ساعات العمل</label>
                        <input
                          type="text"
                          value={cmsWorkingHoursAr}
                          onChange={(e) => setCmsWorkingHoursAr(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Google Maps Location Settings */}
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
                    <div className="border-b border-gray-800 pb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-amber-400" />
                        <h4 className="text-sm font-bold text-amber-400">
                          رابط وخريطة موقع المعرض على Google Maps
                        </h4>
                      </div>
                      {cmsGoogleMapsUrl && (
                        <a
                          href={cmsGoogleMapsUrl.startsWith('http') ? cmsGoogleMapsUrl : `https://maps.google.com/?q=${encodeURIComponent(cmsGoogleMapsUrl)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-amber-400 hover:underline flex items-center gap-1 font-bold bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20"
                        >
                          <span>فتح واختبار الرابط في Google Maps</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-gray-300">
                          رابط موقع المعرض على خرائط جوجل (Google Maps URL):
                        </label>
                        {mapResolving && (
                          <span className="text-[11px] text-amber-400 flex items-center gap-1">
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            <span>جاري معالجة الرابط...</span>
                          </span>
                        )}
                        {!mapResolving && mapResolvedCoords && (
                          <span className="text-[11px] text-emerald-400 flex items-center gap-1 font-mono font-bold">
                            <Check className="w-3.5 h-3.5" />
                            <span>الإحداثيات: {mapResolvedCoords.lat?.toFixed(4)}, {mapResolvedCoords.lng?.toFixed(4)}</span>
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={cmsGoogleMapsUrl}
                        onChange={(e) => {
                          let val = e.target.value;
                          if (val.includes('<iframe')) {
                            const srcMatch = val.match(/src=["']([^"']+)["']/i);
                            if (srcMatch && srcMatch[1]) {
                              val = srcMatch[1];
                            }
                          }
                          setCmsGoogleMapsUrl(val);
                          const sync = parseMapLocation(val, cmsAddressAr || cmsAddressFr);
                          if (sync.embedUrl) {
                            setCmsMapEmbedUrl(sync.embedUrl);
                          }
                        }}
                        placeholder="https://maps.app.goo.gl/... أو https://maps.google.com/?q=36.935,7.868"
                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-gray-500 font-mono focus:border-amber-400 focus:outline-none"
                      />
                      <p className="text-[11px] text-gray-400 mt-1.5">
                        💡 الصق أي رابط من تطبيق خرائط Google أو إحداثيات GPS أو كود التضمين وسيظهر موقع المعرض مباشرة في الإطار أدناه.
                      </p>
                    </div>

                    {/* Live Preview Map Frame inside CMS */}
                    <div className="mt-4 pt-4 border-t border-gray-800">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-gray-300 flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-amber-400" />
                          <span>معاينة حية لإطار الخريطة (Live Map Preview):</span>
                        </span>
                        <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full font-mono border border-emerald-500/20">
                          مفعل ومباشر
                        </span>
                      </div>
                      <div className="rounded-xl overflow-hidden border border-gray-800 bg-gray-950 h-56 relative">
                        <iframe
                          key={cmsMapEmbedUrl || cmsGoogleMapsUrl}
                          src={cmsMapEmbedUrl || parseMapLocation(cmsGoogleMapsUrl, cmsAddressAr || 'الشط، عنابة، الجزائر').embedUrl}
                          title="معاينة خريطة المعرض"
                          className="w-full h-full border-0"
                          loading="lazy"
                          allowFullScreen
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Hero Background Settings */}
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
                    <h4 className="text-sm font-bold text-amber-400 border-b border-gray-800 pb-3 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4" />
                      <span>خلفية الواجهة الرئيسية (Hero Background Media)</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => setCmsHeroBgType('gradient')}
                        className={`p-3 rounded-xl border text-center text-xs font-bold ${
                          cmsHeroBgType === 'gradient'
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-gray-950 border-gray-800 text-gray-400'
                        }`}
                      >
                        تدرج لوني افتراضي (Gradient)
                      </button>

                      <button
                        type="button"
                        onClick={() => setCmsHeroBgType('image')}
                        className={`p-3 rounded-xl border text-center text-xs font-bold ${
                          cmsHeroBgType === 'image'
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-gray-950 border-gray-800 text-gray-400'
                        }`}
                      >
                        صورة بانورامية للمعرض (Photo)
                      </button>

                      <button
                        type="button"
                        onClick={() => setCmsHeroBgType('video')}
                        className={`p-3 rounded-xl border text-center text-xs font-bold ${
                          cmsHeroBgType === 'video'
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                            : 'bg-gray-950 border-gray-800 text-gray-400'
                        }`}
                      >
                        فيديو خلفية سينمائي (Video)
                      </button>
                    </div>

                    {cmsHeroBgType !== 'gradient' && (
                      <div className="space-y-3 pt-2">
                        <label className="block text-xs font-bold text-gray-300">
                          {cmsHeroBgType === 'video' ? 'تحميل ملف فيديو الخلفية (MP4 / WebM):' : 'تحميل صورة الخلفية:'}
                        </label>
                        <div className="flex items-center gap-3">
                          <label className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-bold cursor-pointer border border-gray-700 flex items-center gap-2 transition-colors">
                            <Upload className="w-4 h-4 text-amber-400" />
                            <span>{cmsHeroBgType === 'video' ? 'اختيار ملف فيديو من جهازك' : 'اختيار ملف صورة من جهازك'}</span>
                            <input type="file" accept={cmsHeroBgType === 'video' ? "video/mp4,video/webm" : "image/*"} onChange={handleHeroBgFileUpload} className="hidden" />
                          </label>
                          {cmsHeroBgUrl && (
                            <div className="flex items-center gap-2 bg-gray-950 p-1.5 px-3 rounded-xl border border-gray-800">
                              {cmsHeroBgType === 'video' ? (
                                <span className="text-[11px] text-gray-300 font-bold">تم تحميل ملف الفيديو</span>
                              ) : (
                                <img
                                  src={cmsHeroBgUrl}
                                  alt="Hero Background Preview"
                                  referrerPolicy="no-referrer"
                                  className="w-14 h-9 object-cover rounded"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => setCmsHeroBgUrl('')}
                                className="text-red-400 hover:text-red-300 p-1 rounded hover:bg-red-500/10 transition-colors"
                                title="إلغاء الملف"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Social Media Links */}
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
                    <h4 className="text-sm font-bold text-amber-400 border-b border-gray-800 pb-3 flex items-center gap-2">
                      <Share2 className="w-4 h-4" />
                      <span>روابط منصات التواصل الاجتماعي (Social Media)</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1">رابط فيسبوك (Facebook)</label>
                        <input
                          type="text"
                          value={cmsFacebook}
                          onChange={(e) => setCmsFacebook(e.target.value)}
                          placeholder="https://facebook.com/kadex.dz"
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1">رابط انستغرام (Instagram)</label>
                        <input
                          type="text"
                          value={cmsInstagram}
                          onChange={(e) => setCmsInstagram(e.target.value)}
                          placeholder="https://instagram.com/kadex.dz"
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-300 mb-1">رابط تيك توك (TikTok)</label>
                        <input
                          type="text"
                          value={cmsTiktok}
                          onChange={(e) => setCmsTiktok(e.target.value)}
                          placeholder="https://tiktok.com/@kadex_dz"
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-950 font-black text-sm shadow-xl shadow-amber-500/20"
                  >
                    حفظ التغييرات في إعدادات المعرض
                  </button>

                </form>
              )}

              {/* TAB 4: SECURITY & ADMIN CREDENTIALS (CHANGE EMAIL & PASSWORD) */}
              {activeTab === 'security' && (
                <form onSubmit={handleSaveSecurityCredentials} className="space-y-6 max-w-xl mx-auto animate-fade-in">
                  
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl">
                    
                    <div className="flex items-center gap-3 border-b border-gray-800 pb-4">
                      <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                        <Shield className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="text-base font-black text-white font-cairo">
                          تغيير بيانات الدخول للإدارة (Owner Credentials)
                        </h4>
                        <p className="text-xs text-gray-400">
                          يمكن لمالك المعرض تعديل البريد الإلكتروني وكلمة المرور في أي وقت لحماية حسابه
                        </p>
                      </div>
                    </div>

                    {/* Success Message */}
                    {securitySuccess && (
                      <div className="p-4 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                        <span>تم تحديث وحفظ البريد الإلكتروني وكلمة المرور الجديدة بنجاح!</span>
                      </div>
                    )}

                    {/* Error Message */}
                    {securityError && (
                      <div className="p-4 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-bold flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                        <span>{securityError}</span>
                      </div>
                    )}

                    {/* Change Admin Email */}
                    <div>
                      <label className="block text-xs font-bold text-gray-200 mb-1.5">
                        البريد الإلكتروني الجديد للمشرف (Admin Email) *
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          value={adminEmailSetting}
                          onChange={(e) => setAdminEmailSetting(e.target.value)}
                          placeholder="admin@nacer.dz"
                          className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl py-3 px-4 pl-10 text-sm text-white placeholder-gray-500 focus:outline-none transition-colors"
                        />
                      </div>
                      <span className="text-[11px] text-gray-500 mt-1 block">
                        البريد الحالي المسجل: <strong className="text-amber-400">{initialSettings.adminEmail || 'admin@nacer.dz'}</strong>
                      </span>
                    </div>

                    {/* New Password */}
                    <div>
                      <label className="block text-xs font-bold text-gray-200 mb-1.5">
                        كلمة المرور الجديدة (New Password)
                      </label>
                      <div className="relative">
                        <Key className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showAdminNewPass ? "text" : "password"}
                          value={newPasswordSetting}
                          onChange={(e) => setNewPasswordSetting(e.target.value)}
                          placeholder="اترك فارغاً إن لم ترغب بتغييرها"
                          className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl py-3 px-4 pl-10 text-sm text-white placeholder-gray-500 focus:outline-none transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminNewPass(!showAdminNewPass)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-amber-400 hover:underline"
                        >
                          {showAdminNewPass ? "إخفاء" : "إظهار"}
                        </button>
                      </div>
                    </div>

                    {/* Confirm New Password */}
                    {newPasswordSetting.trim().length > 0 && (
                      <div>
                        <label className="block text-xs font-bold text-gray-200 mb-1.5">
                          تأكيد كلمة المرور الجديدة (Confirm New Password) *
                        </label>
                        <div className="relative">
                          <Key className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type={showAdminConfirmPass ? "text" : "password"}
                            value={confirmPasswordSetting}
                            onChange={(e) => setConfirmPasswordSetting(e.target.value)}
                            placeholder="أعد كتابة كلمة المرور الجديدة"
                            className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl py-3 px-4 pl-10 text-sm text-white placeholder-gray-500 focus:outline-none transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminConfirmPass(!showAdminConfirmPass)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-amber-400 hover:underline"
                          >
                            {showAdminConfirmPass ? "إخفاء" : "إظهار"}
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-950 font-black text-sm shadow-xl shadow-amber-500/25 transition-all mt-4"
                    >
                      حفظ وتحديث بيانات حساب المشرف
                    </button>

                  </div>

                </form>
              )}



            </div>
          </div>
        )}

      </div>

      {/* ==================== ADD / EDIT VEHICLE MODAL FORM ==================== */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 overflow-hidden">
          <div className="bg-[#0D1117] border-0 sm:border border-gray-800 rounded-none sm:rounded-2xl w-full max-w-4xl h-full sm:h-auto sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-gray-100">
            
            {/* Modal Header */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 bg-gray-950 border-b border-gray-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 overflow-hidden">
                <CarIcon className="w-5 h-5 text-amber-400 shrink-0" />
                <h3 className="font-bold text-sm sm:text-lg text-white font-cairo truncate">
                  {editingCar ? `تعديل سيارة: ${editingCar.brand} ${editingCar.model}` : 'إضافة سيارة جديدة للمخزون (تسليم فوري بالجزائر)'}
                </h3>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg bg-gray-900 text-gray-400 hover:text-white border border-gray-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleFormSave} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
              
              {/* SERVICE TYPE SELECTOR (CMS DYNAMIC) */}
              <div className="bg-gray-900 border-2 border-amber-500/30 p-4 rounded-2xl space-y-3 shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 font-cairo">
                      نوع الخدمة / الصنف (Service Type & Category) *
                    </h4>
                  </div>
                  <span className="text-[11px] text-gray-400">
                    حدد الصنف الذي ينتمي إليه هذا العرض
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {cmsServiceTypes.map(st => {
                    const isSelected = carServiceType === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setCarServiceType(st.id)}
                        className={`p-3 rounded-xl border text-right transition-all flex items-center gap-3 ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-500 text-white shadow-md shadow-amber-500/10 ring-1 ring-amber-500/50'
                            : 'bg-gray-950 border-gray-800 text-gray-400 hover:border-gray-700 hover:text-gray-200'
                        }`}
                      >
                        <span className="text-xl p-1.5 rounded-lg bg-gray-900 border border-gray-800 shrink-0">
                          {st.icon || '🚗'}
                        </span>
                        <div className="overflow-hidden">
                          <div className={`font-bold text-xs truncate ${isSelected ? 'text-amber-300' : 'text-gray-300'}`}>
                            {st.nameAr}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate">
                            {st.badgeAr || st.nameAr}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CONDITIONAL RENTAL SPECIFIC FIELDS */}
              {carServiceType === 'car_rental' && (
                <div className="bg-gradient-to-br from-amber-500/10 to-gray-900 border-2 border-amber-500/40 p-5 rounded-2xl space-y-4 shadow-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🔑</span>
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 font-cairo">
                      إعدادات كراء وتأجير السيارات (مع وبدون سائق والشروط)
                    </h4>
                  </div>

                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-amber-400 mb-1">خيارات توفر السائق (Availability Option)</label>
                    <select
                      value={rentalAvailability}
                      onChange={(e) => setRentalAvailability(e.target.value as any)}
                      className="w-full bg-gray-950 border border-amber-500/50 rounded-xl px-3 py-2.5 text-xs text-white font-bold"
                    >
                      <option value="both">كلا الخيارين متاحان (مع وبدون سائق - سعرين)</option>
                      <option value="without_driver_only">بدون سائق فقط (سعر واحد)</option>
                      <option value="with_driver_only">مع سائق إجباري فقط (سعر واحد)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-300 mb-1">أقل عدد أيام للإيجار (Min Days)</label>
                      <input
                        type="number"
                        min={1}
                        value={rentalMinDays}
                        onChange={(e) => setRentalMinDays(Number(e.target.value))}
                        placeholder="3"
                        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-xs text-white"
                      />
                    </div>

                    {rentalAvailability !== 'with_driver_only' && (
                      <div>
                        <label className="block text-xs font-bold text-amber-400 mb-1">السعر بدون سائق (يومياً بالدينار)</label>
                        <input
                          type="number"
                          value={rentalPriceWithoutDriver}
                          onChange={(e) => setRentalPriceWithoutDriver(Number(e.target.value))}
                          placeholder="9500"
                          className="w-full bg-gray-950 border border-amber-500/50 rounded-xl px-3 py-2.5 text-xs text-amber-300 font-bold"
                        />
                      </div>
                    )}

                    {rentalAvailability !== 'without_driver_only' && (
                      <div>
                        <label className="block text-xs font-bold text-emerald-400 mb-1">السعر مع سائق (يومياً بالدينار)</label>
                        <input
                          type="number"
                          value={rentalPriceWithDriver}
                          onChange={(e) => setRentalPriceWithDriver(Number(e.target.value))}
                          placeholder="14000"
                          className="w-full bg-gray-950 border border-emerald-500/50 rounded-xl px-3 py-2.5 text-xs text-emerald-300 font-bold"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">التزامات وشروط العميل (مع وبدون سائق)</label>
                    <textarea
                      value={rentalConditionsAr}
                      onChange={(e) => setRentalConditionsAr(e.target.value)}
                      placeholder="رخصة سياقة سارية لأكثر من سنتين + إيداع بطاقة الهوية أو ضمان مالي + العمر الأدنى 23 سنة..."
                      rows={2}
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-xs text-white leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {/* CONDITIONAL CHINA IMPORT SPECIFIC FIELDS */}
              {carServiceType === 'china_import' && (
                <div className="bg-gradient-to-br from-blue-500/10 to-gray-900 border-2 border-blue-500/40 p-5 rounded-2xl space-y-4 shadow-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🇨🇳</span>
                    <h4 className="text-xs font-black uppercase tracking-wider text-blue-400 font-cairo">
                      إعدادات استيراد السيارات من الصين (مدة النقل والشحن)
                    </h4>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-blue-300 mb-1">مدة النقل والشحن المتوقعة (Shipping Duration)</label>
                    <input
                      type="text"
                      value={shippingDuration}
                      onChange={(e) => setShippingDuration(e.target.value)}
                      placeholder="مثال: 30 إلى 45 يوم (شحن بحري مؤمن)"
                      className="w-full bg-gray-950 border border-blue-500/50 rounded-xl px-3 py-2.5 text-xs text-blue-300 font-bold"
                    />
                    <p className="text-[11px] text-gray-400 mt-1">
                      هذه المدة ستظهر بوضوح للزبون في صفحة تفاصيل السيارة كمدة النقل والشحن من المصانع في الصين إلى الميناء الجزائري.
                    </p>
                  </div>
                </div>
              )}

              {/* STEP 2: VEHICLE CORE SPECS & PRICING */}
              <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800 space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                  <span className="bg-amber-500 text-gray-950 font-black px-2 py-0.5 rounded text-[11px]">البيانات الأساسية</span>
                  <span>معلومات ومواصفات السيارة والأسعار</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  
                  {/* Brand */}
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">الماركة (Brand) *</label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="مثال: Chery, Geely, Jetour, BYD"
                      required
                      className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl py-2.5 px-3 text-xs text-white"
                    />
                  </div>

                  {/* Model */}
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">الموديل (Model) *</label>
                    <input
                      type="text"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder="مثال: Tiggo 8 Pro Max"
                      required
                      className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl py-2.5 px-3 text-xs text-white"
                    />
                  </div>

                  {/* Year */}
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">سنة الصنع (Year) *</label>
                    <input
                      type="number"
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                      placeholder="2024"
                      required
                      className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl py-2.5 px-3 text-xs text-white"
                    />
                  </div>

                  {/* Price DZD (Only for Sales / Imports, hidden for Rental cars) */}
                  {carServiceType !== 'car_rental' && (
                    <div>
                      <label className="block text-xs font-bold text-amber-400 mb-1">
                        السعر بالدينار الجزائري (DZD) *
                      </label>
                      <input
                        type="number"
                        value={priceDzd}
                        onChange={(e) => setPriceDzd(Number(e.target.value))}
                        placeholder="مثال: 5800000 (0 لحسب الطلب)"
                        required={carServiceType !== 'car_rental'}
                        className="w-full bg-gray-950 border border-amber-500/60 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-amber-300 font-bold"
                      />
                    </div>
                  )}

                  {/* Fuel Type */}
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">نوع الوقود</label>
                    <select
                      value={fuelType}
                      onChange={(e) => setFuelType(e.target.value as FuelType)}
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl py-2.5 px-3 text-xs text-white"
                    >
                      <option value="Essence">بنزين (Essence)</option>
                      <option value="Électrique">كهربائية 100% (Électrique)</option>
                      <option value="Hybride">هجينة (Hybride / PHEV)</option>
                      <option value="Diesel">مازوت (Diesel)</option>
                    </select>
                  </div>

                  {/* Transmission */}
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">علبة السرعة</label>
                    <select
                      value={transmission}
                      onChange={(e) => setTransmission(e.target.value as Transmission)}
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl py-2.5 px-3 text-xs text-white"
                    >
                      <option value="Automatic">أوتوماتيك (Automatic)</option>
                      <option value="Manual">يدوي (Manual)</option>
                    </select>
                  </div>

                  {/* Mileage */}
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">المسافة المقطوعة</label>
                    <input
                      type="text"
                      value={mileage}
                      onChange={(e) => setMileage(e.target.value)}
                      placeholder="0 كم (جديدة)"
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl py-2.5 px-3 text-xs text-white"
                    />
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">هاتف التواصل للسيارة</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+213 550 12 34 56"
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl py-2.5 px-3 text-xs text-white"
                    />
                  </div>

                  {/* WhatsApp */}
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">رقم الواتساب (صيغة دولية)</label>
                    <input
                      type="text"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="+213550123456"
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl py-2.5 px-3 text-xs text-white"
                    />
                  </div>

                </div>

                {/* Colors Section */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-800">
                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">اللون الخارجي (Outside Color)</label>
                    <input
                      type="text"
                      value={exteriorColor}
                      onChange={(e) => setExteriorColor(e.target.value)}
                      placeholder="مثال: أبيض لؤلؤي / Blanc Nacré"
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl py-2 px-3 text-xs text-white mb-2"
                    />
                    <div className="flex flex-wrap gap-1">
                      {EXTERIOR_COLOR_OPTIONS.slice(0, 5).map(col => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setExteriorColor(col)}
                          className="text-[10px] px-2 py-0.5 rounded bg-gray-800 hover:bg-gray-700 text-gray-300"
                        >
                          {col.split('/')[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-300 mb-1">لون المقصورة (Inside Color)</label>
                    <input
                      type="text"
                      value={interiorColor}
                      onChange={(e) => setInteriorColor(e.target.value)}
                      placeholder="مثال: جلد بني فاخر / Cuir Marron"
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl py-2 px-3 text-xs text-white mb-2"
                    />
                    <div className="flex flex-wrap gap-1">
                      {INTERIOR_COLOR_OPTIONS.slice(0, 4).map(col => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setInteriorColor(col)}
                          className="text-[10px] px-2 py-0.5 rounded bg-gray-800 hover:bg-gray-700 text-gray-300"
                        >
                          {col.split('/')[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Specs */}
                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-1">المواصفات والتجهيزات (افصل بينها بفارزة ",")</label>
                  <input
                    type="text"
                    value={specsInput}
                    onChange={(e) => setSpecsInput(e.target.value)}
                    placeholder="شاشة لمس 12.3 بوصة, كاميرا 360°, فتحة سقف بانوراما, مقاعد كهربائية مع تدفئة"
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl py-2.5 px-3 text-xs text-white"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-1">الوصف باللغة العربية</label>
                  <textarea
                    rows={2}
                    value={descAr}
                    onChange={(e) => setDescAr(e.target.value)}
                    placeholder="اكتب وصفاً مفصلاً عن حالة السيارة، الضمان، والوثائق..."
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-xs text-white"
                  />
                </div>

              </div>

              {/* STEP 3: PHOTOS & FICHE TECHNIQUE */}
              <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800 space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                  <span className="bg-amber-500 text-gray-950 font-black px-2 py-0.5 rounded text-[11px]">الصور والملفات</span>
                  <span>معرض الصور والبطاقة الفنية (Fiche Technique)</span>
                </h4>

                {/* Upload Photos from device */}
                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-2">
                    تحميل صور السيارة من الجهاز (يمكن اختيار عدة صور دفعة واحدة):
                  </label>
                  <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-700 hover:border-amber-400 rounded-2xl bg-gray-950 cursor-pointer transition-colors group">
                    <Upload className="w-8 h-8 text-gray-500 group-hover:text-amber-400 mb-2 transition-colors" />
                    <span className="text-xs font-bold text-gray-300">انقر هنا لاختيار صور من الجهاز أو السحب والإفلات</span>
                    <span className="text-[10px] text-gray-500 mt-1">يتم ضغط الصور تلقائياً لتسريع التحميل والتخزين</span>
                    <input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>

                {/* Image Previews */}
                {uploadedPhotos.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-gray-300 mb-2">الصور المرفوعة ({uploadedPhotos.length}) - انقر على صورة لتعيينها كرئيسية:</p>
                    <div className="flex flex-wrap gap-3">
                      {uploadedPhotos.map((img, idx) => (
                        <div key={idx} className="relative group/thumb">
                          <img
                            src={img}
                            alt={`Preview ${idx + 1}`}
                            className={`w-20 h-20 object-cover rounded-xl border-2 cursor-pointer transition-all ${
                              (mainImage === img || (!mainImage && idx === 0))
                                ? 'border-amber-400 ring-2 ring-amber-400/30'
                                : 'border-gray-800 opacity-70 hover:opacity-100'
                            }`}
                            onClick={() => setMainImage(img)}
                          />
                          {(mainImage === img || (!mainImage && idx === 0)) && (
                            <span className="absolute top-1 right-1 bg-amber-500 text-gray-950 text-[9px] font-black px-1 rounded shadow">
                              الرئيسية
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setUploadedPhotos(prev => prev.filter((_, i) => i !== idx))}
                            className="absolute -top-1.5 -left-1.5 bg-red-600 text-white rounded-full p-0.5 opacity-0 group-hover/thumb:opacity-100 transition-opacity"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Fiche Technique File Upload */}
                <div className="pt-2 border-t border-gray-800">
                  <label className="block text-xs font-bold text-gray-300 mb-1">
                    البطاقة الفنية (Fiche Technique / Technical Sheet):
                  </label>
                  <div className="flex gap-2 items-center">
                    <label className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-bold cursor-pointer border border-gray-700 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-amber-400" />
                      <span>{ficheTechniqueName ? `تم اختيار: ${ficheTechniqueName}` : 'اختيار ملف البطاقة الفنية (PDF / DOC)'}</span>
                      <input type="file" accept=".pdf,.doc,.docx,image/*" onChange={handleFicheTechniqueUpload} className="hidden" />
                    </label>
                    {ficheTechnique && (
                      <button
                        type="button"
                        onClick={() => { setFicheTechnique(''); setFicheTechniqueName(''); }}
                        className="p-2 text-red-400 hover:text-red-300"
                        title="إلغاء الملف"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-gray-800">
                {editingCar ? (
                  <button
                    type="button"
                    onClick={() => setDeletingCar(editingCar)}
                    className="px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف هذه السيارة</span>
                  </button>
                ) : <div />}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-5 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-950 font-black text-xs shadow-lg shadow-amber-500/20"
                  >
                    {editingCar ? 'حفظ التعديلات' : 'إضافة السيارة للمعرض'}
                  </button>
                </div>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ==================== ADD / EDIT RENTAL BOOKING MODAL ==================== */}
      {isBookingModalOpen && (
        <div className="fixed inset-0 z-[65] bg-black/85 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 overflow-hidden animate-fade-in">
          <div className="bg-[#0D1117] border-0 sm:border border-amber-500/30 rounded-none sm:rounded-2xl w-full max-w-2xl h-full sm:h-auto sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-right text-gray-100">
            
            {/* Modal Header */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 bg-gray-950 border-b border-gray-800 flex items-center justify-between shrink-0 gap-2">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <CalendarCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="overflow-hidden">
                  <h3 className="text-sm sm:text-base font-extrabold text-white font-cairo truncate">
                    {editingBooking ? 'تعديل حجز الزبون والتواريخ' : 'تسجيل حجز كراء جديد'}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-gray-400 truncate">
                    يتم حجب الأيام المسجلة تلقائياً في تقويم السيارة
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBookingModalOpen(false)}
                className="p-1.5 sm:p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors shrink-0"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveBookingForm} className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto">
              
              {/* Select Car */}
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1.5">
                  السيارة المراد كراؤها وتأجيرها *
                </label>
                <select
                  value={bookingCarId}
                  onChange={(e) => {
                    const cId = e.target.value;
                    setBookingCarId(cId);
                    const selectedC = cars.find(c => c.id === cId);
                    if (selectedC) {
                      const daily = bookingRentalMode === 'with_driver'
                        ? (selectedC.rentalPriceWithDriver || (selectedC.priceDzd || 9500) + 4000)
                        : (selectedC.rentalPriceWithoutDriver || selectedC.priceDzd || 9500);
                      setBookingDailyPrice(daily);
                      const d = calculateDays(bookingStartDate, bookingEndDate);
                      setBookingTotalPrice(daily * d);
                    }
                  }}
                  required
                  className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold"
                >
                  <option value="">-- اختر السيارة من الأسطول --</option>
                  {(rentalCars.length > 0 ? rentalCars : cars).map(c => (
                    <option key={c.id} value={c.id}>
                      {c.brand} {c.model} ({c.year}) - {c.rentalPriceWithoutDriver ? `${new Intl.NumberFormat('fr-DZ').format(c.rentalPriceWithoutDriver)} د.ج/يوم` : `${new Intl.NumberFormat('fr-DZ').format(c.priceDzd)} د.ج`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Client Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-1">
                    اسم ولقب الزبون (Client Name) *
                  </label>
                  <input
                    type="text"
                    value={bookingClientName}
                    onChange={(e) => setBookingClientName(e.target.value)}
                    placeholder="مثال: سليم بلقاسم"
                    required
                    className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-1">
                    رقم هاتف الزبون (Phone Number) *
                  </label>
                  <input
                    type="text"
                    value={bookingClientPhone}
                    onChange={(e) => setBookingClientPhone(e.target.value)}
                    placeholder="+213 550 12 34 56"
                    required
                    className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono"
                  />
                </div>
              </div>

              {/* Dates Grid with Conflict Detection */}
              <div className={`p-4 rounded-xl border transition-all ${
                bookingConflict?.hasConflict 
                  ? 'bg-red-950/20 border-red-500/60 shadow-lg shadow-red-950/30' 
                  : 'bg-gray-950/70 border-gray-800/80'
              }`}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-xs font-bold mb-1 flex items-center gap-1 ${
                      bookingConflict?.hasConflict ? 'text-red-300' : 'text-amber-300'
                    }`}>
                      <CalendarIcon className="w-3.5 h-3.5" />
                      <span>تاريخ بداية الإيجار (Start Date) *</span>
                    </label>
                    <input
                      type="date"
                      value={bookingStartDate}
                      onChange={(e) => {
                        const newStart = e.target.value;
                        setBookingStartDate(newStart);
                        if (bookingEndDate && bookingEndDate >= newStart) {
                          const d = calculateDays(newStart, bookingEndDate);
                          setBookingTotalPrice(bookingDailyPrice * d);
                        }
                      }}
                      required
                      className={`w-full bg-gray-900 border rounded-xl px-3.5 py-2.5 text-xs text-white font-mono transition-colors ${
                        bookingConflict?.hasConflict 
                          ? 'border-red-500 ring-1 ring-red-500/50 focus:border-red-400' 
                          : 'border-gray-700 focus:border-amber-400'
                      }`}
                    />
                  </div>

                  <div>
                    <label className={`block text-xs font-bold mb-1 flex items-center gap-1 ${
                      bookingConflict?.hasConflict ? 'text-red-300' : 'text-amber-300'
                    }`}>
                      <CalendarIcon className="w-3.5 h-3.5" />
                      <span>تاريخ نهاية الإيجار والتسليم (End Date) *</span>
                    </label>
                    <input
                      type="date"
                      value={bookingEndDate}
                      min={bookingStartDate}
                      onChange={(e) => {
                        const newEnd = e.target.value;
                        setBookingEndDate(newEnd);
                        if (bookingStartDate && newEnd >= bookingStartDate) {
                          const d = calculateDays(bookingStartDate, newEnd);
                          setBookingTotalPrice(bookingDailyPrice * d);
                        }
                      }}
                      required
                      className={`w-full bg-gray-900 border rounded-xl px-3.5 py-2.5 text-xs text-white font-mono transition-colors ${
                        bookingConflict?.hasConflict 
                          ? 'border-red-500 ring-1 ring-red-500/50 focus:border-red-400' 
                          : 'border-gray-700 focus:border-amber-400'
                      }`}
                    />
                  </div>
                </div>

                {/* Conflict Alert Banner */}
                {bookingConflict?.hasConflict && (
                  <div className="mt-3.5 p-3 rounded-xl bg-red-950/60 border border-red-500/60 text-red-200 text-xs flex items-start gap-2.5 animate-shake">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-extrabold text-red-300">
                        ⚠️ تعارض في التواريخ: هذه السيارة محجوزة مسبقاً في نفس الفترة!
                      </p>
                      <p className="text-[11px] text-red-300/90 leading-relaxed">
                        الأيام المتعارضة ({bookingConflict.conflictingDates.length} يوم): <strong className="text-white font-mono">{bookingConflict.conflictingDates.join(' ، ')}</strong>
                        {bookingConflict.conflictClientName && (
                          <span className="block mt-0.5 text-amber-300 font-medium">
                            مسجلة مسبقاً لـ: <strong>{bookingConflict.conflictClientName}</strong> {bookingConflict.conflictClientPhone ? `(${bookingConflict.conflictClientPhone})` : ''}
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-red-400 font-semibold">
                        لا يمكن حفظ هذا الحجز لتجنب الحجز المزدوج لنفس السيارة. يرجى اختيار تاريخ آخر شاغر.
                      </p>
                    </div>
                  </div>
                )}

                {/* Existing Booked Periods for this car */}
                {existingBookedPeriods.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-800/80">
                    <span className="text-[11px] font-bold text-gray-400 block mb-1.5 flex items-center gap-1.5">
                      <CalendarX className="w-3.5 h-3.5 text-amber-400" />
                      <span>الفترات المحجوزة مسبقاً لهذه السيارة في النظام:</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {existingBookedPeriods.map((p, pIdx) => (
                        <span 
                          key={p.id || pIdx}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-900 border border-gray-700/80 text-[10px] font-mono text-gray-300"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-red-400"></span>
                          <span className="text-white font-bold">{p.startDate}</span>
                          <span className="text-gray-500">←</span>
                          <span className="text-white font-bold">{p.endDate}</span>
                          <span className="text-amber-400 font-sans">({p.clientName})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-gray-400 pt-3 mt-2 border-t border-gray-800/60">
                  <span>المدة المحسوبة للحجز:</span>
                  <span className={`font-bold px-2.5 py-0.5 rounded-full border ${
                    bookingConflict?.hasConflict
                      ? 'bg-red-500/20 text-red-300 border-red-500/40'
                      : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  }`}>
                    {calculateDays(bookingStartDate, bookingEndDate)} أيام
                  </span>
                </div>
              </div>

              {/* Rental Mode & Pricing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-1">نوع الكراء</label>
                  <select
                    value={bookingRentalMode}
                    onChange={(e) => {
                      const mode = e.target.value as 'without_driver' | 'with_driver';
                      setBookingRentalMode(mode);
                      const targetC = cars.find(c => c.id === bookingCarId);
                      if (targetC) {
                        const daily = mode === 'with_driver'
                          ? (targetC.rentalPriceWithDriver || (targetC.priceDzd || 9500) + 4000)
                          : (targetC.rentalPriceWithoutDriver || targetC.priceDzd || 9500);
                        setBookingDailyPrice(daily);
                        const d = calculateDays(bookingStartDate, bookingEndDate);
                        setBookingTotalPrice(daily * d);
                      }
                    }}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    <option value="without_driver">بدون سائق (قيادة ذاتية)</option>
                    <option value="with_driver">مع سائق خاص VIP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-300 mb-1">السعر اليومي (DZD)</label>
                  <input
                    type="number"
                    value={bookingDailyPrice}
                    onChange={(e) => {
                      const daily = Number(e.target.value);
                      setBookingDailyPrice(daily);
                      const d = calculateDays(bookingStartDate, bookingEndDate);
                      setBookingTotalPrice(daily * d);
                    }}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-xs text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-amber-400 mb-1">المبلغ الإجمالي المتفق عليه</label>
                  <input
                    type="number"
                    value={bookingTotalPrice}
                    onChange={(e) => setBookingTotalPrice(Number(e.target.value))}
                    className="w-full bg-gray-950 border border-amber-500/50 rounded-xl px-3 py-2.5 text-xs text-amber-300 font-black"
                  />
                </div>
              </div>

              {/* Additional Notes */}
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">
                  ملاحظات إضافية حول الحجز (الضمان، رخصة السياقة، مكان وتوقيت الاستلام...)
                </label>
                <input
                  type="text"
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                  placeholder="مثال: تم إيداع جواز السفر كضمان + تسليم السيارة بمطار هواري بومدين"
                  className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsBookingModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={Boolean(bookingConflict?.hasConflict)}
                  className={`px-6 py-2.5 rounded-xl font-black text-xs shadow-lg flex items-center gap-2 transition-all ${
                    bookingConflict?.hasConflict
                      ? 'bg-gray-800 text-gray-500 cursor-not-allowed opacity-60'
                      : 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-gray-950 shadow-amber-500/20'
                  }`}
                  title={bookingConflict?.hasConflict ? 'لا يمكن الحجز في تواريخ محجوزة مسبقاً' : 'حفظ الحجز'}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{editingBooking ? 'حفظ تعديلات الحجز' : 'تأكيد وحفظ الحجز في التقويم'}</span>
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ==================== IN-APP DELETE CAR CONFIRMATION MODAL ==================== */}
      {deletingCar && (
        <div className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#0D1117] border border-red-500/30 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 text-right text-gray-100">
            
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white font-cairo">
                  تأكيد حذف السيارة من المخزون
                </h3>
                <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                  هل أنت متأكد من رغبتك في حذف سيارة <strong className="text-white">{deletingCar.brand} {deletingCar.model}</strong> نهائياً من صالة العرض والمخزون؟
                </p>
              </div>
            </div>

            {/* Car Preview Summary */}
            <div className="bg-gray-950 border border-gray-800 rounded-xl p-3 flex items-center gap-3">
              <img
                src={deletingCar.mainImage}
                alt={deletingCar.model}
                referrerPolicy="no-referrer"
                className="w-16 h-16 object-cover rounded-lg border border-gray-800 shrink-0"
              />
              <div className="overflow-hidden">
                <h4 className="text-sm font-bold text-white truncate">
                  {deletingCar.brand} {deletingCar.model} ({deletingCar.year})
                </h4>
                <p className="text-xs text-amber-400 font-black mt-0.5">
                  {deletingCar.priceFormatted || `${new Intl.NumberFormat('fr-DZ').format(deletingCar.priceDzd)} د.ج`}
                </p>
                <span className="text-[10px] text-gray-400 block truncate">
                  {deletingCar.exteriorColor || deletingCar.color} • {deletingCar.mileage}
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingCar(null)}
                className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold transition-colors disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-red-600/25 transition-all disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري الحذف...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>نعم، حذف السيارة نهائياً</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ==================== IN-APP DELETE BOOKING CONFIRMATION MODAL ==================== */}
      {deletingBooking && (
        <div className="fixed inset-0 z-[75] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#0D1117] border border-red-500/30 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 text-right text-gray-100">
            
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white font-cairo">
                  تأكيد حذف / إلغاء حجز الزبون
                </h3>
                <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                  هل أنت متأكد من رغبتك في حذف حجز الزبون <strong className="text-white font-bold">{deletingBooking.booking.clientName}</strong>؟
                  سيتم تحرير الأيام المحجوزة في التقويم فوراً لتصبح متاحة لزبائن آخرين.
                </p>
              </div>
            </div>

            {/* Booking Summary Box */}
            <div className="bg-gray-950 border border-gray-800 rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-gray-300">
                <span className="text-gray-500">السيارة:</span>
                <span className="font-bold text-white">{deletingBooking.car.brand} {deletingBooking.car.model}</span>
              </div>
              <div className="flex items-center justify-between text-gray-300">
                <span className="text-gray-500">فترة الحجز:</span>
                <span className="font-mono text-amber-300 font-bold">
                  {deletingBooking.booking.startDate} ⬅ {deletingBooking.booking.endDate}
                </span>
              </div>
              <div className="flex items-center justify-between text-gray-300">
                <span className="text-gray-500">الهاتف:</span>
                <span className="font-mono text-gray-200">{deletingBooking.booking.clientPhone}</span>
              </div>
              <div className="flex items-center justify-between text-gray-300">
                <span className="text-gray-500">المبلغ الإجمالي:</span>
                <span className="font-bold text-emerald-400">
                  {new Intl.NumberFormat('fr-DZ').format(deletingBooking.booking.totalPrice)} د.ج
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingBooking(null)}
                className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBooking}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-red-600/25 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>نعم، حذف الحجز وتحرير الأيام</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default AdminPanel;
