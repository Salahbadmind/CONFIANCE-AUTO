/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, CheckCircle2, 
  XCircle, Clock, AlertCircle, Phone, MessageCircle, Info, ShieldCheck, Sparkles 
} from 'lucide-react';
import { Car, Language, RentalBooking } from '../types';

interface RentalAvailabilityCalendarProps {
  car: Car;
  lang?: Language;
  selectedRentalMode?: 'without_driver' | 'with_driver';
  isAdminMode?: boolean;
  onToggleDateAvailability?: (dateStr: string) => void;
  onSelectBooking?: (booking: RentalBooking) => void;
  className?: string;
}

const MONTH_NAMES_AR = [
  'جانفي (يناير)', 'فيفري (فبراير)', 'مارس', 'أفريل (أبريل)', 'ماي (مايو)', 'جوان (يونيو)',
  'جويلية (يوليو)', 'أوت (أغسطس)', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const MONTH_NAMES_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

const DAY_NAMES_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const DAY_NAMES_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

// Helper to format Date to 'YYYY-MM-DD'
export function formatDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const RentalAvailabilityCalendar: React.FC<RentalAvailabilityCalendarProps> = ({
  car,
  lang = 'ar',
  selectedRentalMode = 'without_driver',
  isAdminMode = false,
  onToggleDateAvailability,
  onSelectBooking,
  className = ''
}) => {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [currentYear, setCurrentYear] = useState<number>(() => today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => today.getMonth());

  // Client Selection Range state
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);

  // Compute all unavailable / reserved dates from both explicit array and active bookings
  const { reservedDatesSet, bookingDateMap } = useMemo(() => {
    const set = new Set<string>();
    const bMap = new Map<string, RentalBooking>();

    // 1. Explicit unavailable dates
    if (car.rentalUnavailableDates && Array.isArray(car.rentalUnavailableDates)) {
      car.rentalUnavailableDates.forEach(d => {
        if (d) set.add(d);
      });
    }

    // 2. Active / confirmed bookings
    if (car.rentalBookings && Array.isArray(car.rentalBookings)) {
      car.rentalBookings.forEach(booking => {
        if (booking.status !== 'cancelled' && booking.startDate && booking.endDate) {
          const start = new Date(booking.startDate);
          const end = new Date(booking.endDate);
          start.setHours(0, 0, 0, 0);
          end.setHours(0, 0, 0, 0);

          let cur = new Date(start);
          while (cur <= end) {
            const key = formatDateKey(cur);
            set.add(key);
            bMap.set(key, booking);
            cur.setDate(cur.getDate() + 1);
          }
        }
      });
    }

    return { reservedDatesSet: set, bookingDateMap: bMap };
  }, [car.rentalUnavailableDates, car.rentalBookings]);

  // Navigate months
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  // Calendar matrix calculations
  const daysInMonth = useMemo(() => {
    return new Date(currentYear, currentMonth + 1, 0).getDate();
  }, [currentYear, currentMonth]);

  const firstDayOfWeek = useMemo(() => {
    return new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sunday
  }, [currentYear, currentMonth]);

  // Handle day click
  const handleDayClick = (dateStr: string, isPast: boolean, isReserved: boolean) => {
    if (isPast) return;

    if (isAdminMode) {
      if (onToggleDateAvailability) {
        onToggleDateAvailability(dateStr);
      }
      const booking = bookingDateMap.get(dateStr);
      if (booking && onSelectBooking) {
        onSelectBooking(booking);
      }
      return;
    }

    // Client Selection logic
    if (isReserved) {
      // Cannot select a reserved date
      return;
    }

    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(dateStr);
      setRangeEnd(null);
    } else if (rangeStart && !rangeEnd) {
      if (dateStr < rangeStart) {
        setRangeStart(dateStr);
        setRangeEnd(null);
      } else if (dateStr === rangeStart) {
        setRangeStart(null);
        setRangeEnd(null);
      } else {
        // Verify that no intermediate dates in [rangeStart, dateStr] are reserved
        const s = new Date(rangeStart);
        const e = new Date(dateStr);
        s.setHours(0, 0, 0, 0);
        e.setHours(0, 0, 0, 0);
        let hasConflict = false;
        let cur = new Date(s);
        while (cur <= e) {
          if (reservedDatesSet.has(formatDateKey(cur))) {
            hasConflict = true;
            break;
          }
          cur.setDate(cur.getDate() + 1);
        }

        if (hasConflict) {
          // If intermediate dates are blocked, set new starting date instead of invalid range
          setRangeStart(dateStr);
          setRangeEnd(null);
        } else {
          setRangeEnd(dateStr);
        }
      }
    }
  };

  // Calculate selected range summary
  const rangeSummary = useMemo(() => {
    if (!rangeStart) return null;
    const s = new Date(rangeStart);
    const e = rangeEnd ? new Date(rangeEnd) : new Date(rangeStart);
    s.setHours(0, 0, 0, 0);
    e.setHours(0, 0, 0, 0);

    let daysCount = 0;
    let hasReservedConflict = false;
    let cur = new Date(s);

    while (cur <= e) {
      const k = formatDateKey(cur);
      if (reservedDatesSet.has(k)) {
        hasReservedConflict = true;
      }
      daysCount++;
      cur.setDate(cur.getDate() + 1);
    }

    const minDays = car.rentalMinDays || 3;
    const isBelowMinDays = rangeEnd ? daysCount < minDays : false;

    const dailyPrice = selectedRentalMode === 'with_driver'
      ? (car.rentalPriceWithDriver || (car.priceDzd + 4000))
      : (car.rentalPriceWithoutDriver || car.priceDzd || 9500);

    const totalPrice = daysCount * dailyPrice;

    return {
      startDate: rangeStart,
      endDate: rangeEnd || rangeStart,
      isSingleDay: !rangeEnd || rangeStart === rangeEnd,
      daysCount,
      hasReservedConflict,
      isBelowMinDays,
      minDays,
      dailyPrice,
      totalPrice
    };
  }, [rangeStart, rangeEnd, reservedDatesSet, selectedRentalMode, car]);

  // Client WhatsApp Link with selected dates
  const whatsappUrl = useMemo(() => {
    if (!rangeSummary) return '';
    const phoneClean = (car.whatsapp || car.phone || '+213550123456').replace(/\D/g, '');
    const optionText = selectedRentalMode === 'with_driver' ? 'مع سائق محترف' : 'بدون سائق';
    const text = `مرحباً معرض KADEX DZ، أود حجز سيارة ${car.brand} ${car.model} (${car.year}) لكراء ${optionText} من تاريخ ${rangeSummary.startDate} إلى تاريخ ${rangeSummary.endDate} (${rangeSummary.daysCount} أيام). الإجمالي التقديري: ${new Intl.NumberFormat('fr-DZ').format(rangeSummary.totalPrice)} د.ج.`;
    return `https://wa.me/${phoneClean}?text=${encodeURIComponent(text)}`;
  }, [car, rangeSummary, selectedRentalMode]);

  return (
    <div className={`bg-gray-950/90 border border-gray-800 rounded-2xl p-4 sm:p-5 shadow-2xl ${className}`}>
      
      {/* Header with Title & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <CalendarIcon className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-black text-white font-cairo flex items-center gap-2">
              <span>تقويم توفر السيارة وتواريخ الحجز</span>
              <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-500/30">
                مباشر
              </span>
            </h4>
            <p className="text-[11px] text-gray-400">
              {isAdminMode 
                ? 'إدارة الأيام المتاحة والمحجوزة للسيارة (اضغط على أي يوم للتعديل)'
                : 'الأيام الخضراء متاحة للحجز الفوري، والأيام الحمراء محجوزة مسبقاً'}
            </p>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-[11px] text-gray-400 bg-gray-900/80 px-3 py-1.5 rounded-xl border border-gray-800 shrink-0">
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50"></span>
            <span>متاح (Disponible)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-sm shadow-red-500/50"></span>
            <span>محجوز (Réservé)</span>
          </div>
        </div>
      </div>

      {/* Month Navigation Bar */}
      <div className="flex items-center justify-between py-3.5 px-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="p-1.5 sm:p-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-gray-300 hover:text-white border border-gray-800 transition-colors"
          title="الشهر السابق"
        >
          <ChevronRight className="w-4 h-4 rtl:rotate-180" />
        </button>

        <div className="text-center">
          <span className="text-sm sm:text-base font-black text-white font-cairo">
            {lang === 'fr' ? MONTH_NAMES_FR[currentMonth] : MONTH_NAMES_AR[currentMonth]} {currentYear}
          </span>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          className="p-1.5 sm:p-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-gray-300 hover:text-white border border-gray-800 transition-colors"
          title="الشهر القادم"
        >
          <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
        </button>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {(lang === 'fr' ? DAY_NAMES_FR : DAY_NAMES_AR).map((dayName, idx) => (
          <div key={idx} className="text-[11px] font-bold text-gray-400 py-1">
            {dayName}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {/* Empty cells for preceding days */}
        {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
          <div key={`empty-${idx}`} className="h-10 sm:h-12 rounded-xl bg-transparent opacity-10" />
        ))}

        {/* Days of current month */}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const dayNum = idx + 1;
          const dayDate = new Date(currentYear, currentMonth, dayNum);
          dayDate.setHours(0, 0, 0, 0);
          const dateStr = formatDateKey(dayDate);

          const isPast = dayDate < today;
          const isToday = dayDate.getTime() === today.getTime();
          const isReserved = reservedDatesSet.has(dateStr);
          const booking = bookingDateMap.get(dateStr);

          // Range highlight logic
          const isInSelectedRange = rangeStart && rangeEnd 
            ? (dateStr >= rangeStart && dateStr <= rangeEnd)
            : dateStr === rangeStart;

          const isRangeStart = dateStr === rangeStart;
          const isRangeEnd = dateStr === rangeEnd;

          let dayStyle = 'bg-gray-900/80 text-gray-200 hover:bg-emerald-950/40 hover:border-emerald-500/40 border-gray-800/80';
          let statusDot = <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/80"></span>;

          if (isPast) {
            dayStyle = 'bg-gray-950/40 text-gray-600 border-gray-900 cursor-not-allowed opacity-50';
            statusDot = null;
          } else if (isReserved) {
            dayStyle = 'bg-red-950/30 text-red-300 border-red-500/40 hover:bg-red-950/50 shadow-inner';
            statusDot = <span className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-sm shadow-red-500/50"></span>;
          } else if (isInSelectedRange) {
            dayStyle = 'bg-amber-500 text-gray-950 font-black border-amber-400 shadow-lg shadow-amber-500/30 scale-[1.02]';
            statusDot = <span className="w-1.5 h-1.5 rounded-full bg-gray-950"></span>;
          }

          return (
            <button
              key={dateStr}
              type="button"
              disabled={isPast && !isAdminMode}
              onClick={() => handleDayClick(dateStr, isPast, isReserved)}
              className={`relative h-10 sm:h-12 rounded-xl border flex flex-col items-center justify-between p-1 transition-all group ${dayStyle}`}
              title={
                isPast 
                  ? 'يوم سابق'
                  : isReserved 
                  ? (isAdminMode && booking ? `حجز لـ: ${booking.clientName} (${booking.clientPhone})` : 'محجوزة مسبقاً (غير متاحة)')
                  : 'متاحة للحجز (اضغط للاختيار)'
              }
            >
              <div className="w-full flex items-center justify-between px-1">
                <span className={`text-[11px] sm:text-xs font-bold ${isToday ? 'underline decoration-amber-400 decoration-2 font-black' : ''}`}>
                  {dayNum}
                </span>
                {statusDot}
              </div>

              <span className={`text-[9px] truncate max-w-full font-semibold px-0.5 ${
                isInSelectedRange 
                  ? 'text-gray-950 font-bold' 
                  : isReserved 
                  ? 'text-red-400' 
                  : isPast 
                  ? 'text-gray-600' 
                  : 'text-emerald-400 group-hover:text-emerald-300'
              }`}>
                {isPast ? 'مضى' : isReserved ? 'محجوز' : 'متاح'}
              </span>

              {/* Admin Mode: Booking client indicator badge */}
              {isAdminMode && booking && (
                <div className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-gray-950 animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Range Summary Box (For Clients & Visitors) */}
      {!isAdminMode && rangeSummary && (
        <div className="mt-4 pt-4 border-t border-gray-800 animate-fade-in">
          {rangeSummary.hasReservedConflict ? (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">الفترة المختارة تحتوي على أيام محجوزة مسبقاً</p>
                <p className="text-[11px] text-red-400/90 mt-0.5">
                  يرجى اختيار تاريخ بداية ونهاية خالي من الأيام الحمراء المحجوزة.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-gradient-to-br from-amber-500/15 via-gray-900 to-gray-900 border border-amber-500/40 p-4 rounded-xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800 pb-2.5">
                <div>
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block">
                    الفترة المختارة للحجز:
                  </span>
                  <div className="text-xs sm:text-sm font-black text-white font-cairo flex items-center gap-2 mt-0.5">
                    <span>من {rangeSummary.startDate}</span>
                    <span>إلى {rangeSummary.endDate}</span>
                    <span className="bg-amber-500/20 text-amber-300 text-xs px-2 py-0.5 rounded-full border border-amber-500/30">
                      {rangeSummary.daysCount} {rangeSummary.daysCount === 1 ? 'يوم' : 'أيام'}
                    </span>
                  </div>
                </div>

                <div className="text-right sm:text-left">
                  <span className="text-[10px] text-gray-400 block">الإجمالي التقديري:</span>
                  <span className="text-base sm:text-lg font-black text-amber-400">
                    {new Intl.NumberFormat('fr-DZ').format(rangeSummary.totalPrice)} د.ج
                  </span>
                </div>
              </div>

              {rangeSummary.isBelowMinDays && (
                <div className="text-[11px] text-amber-300/90 flex items-center gap-1.5 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>تنبيه: الحد الأدنى المطلوب لكراء هذه السيارة هو {rangeSummary.minDays} أيام.</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition-all hover:scale-[1.02]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>تأكيد الحجز فوراً عبر الواتساب</span>
                </a>

                <a
                  href={`tel:${car.phone}`}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-gray-950 font-black text-xs shadow-lg shadow-amber-500/20 transition-all hover:scale-[1.02]"
                >
                  <Phone className="w-4 h-4 fill-gray-950" />
                  <span>اتصل بالمعرض للحجز</span>
                </a>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
