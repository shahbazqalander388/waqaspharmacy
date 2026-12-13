import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ShieldCheck, Sparkles, MapPin } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import SEO from '../components/common/SEO';
import ReviewsSection from '../components/ReviewsSection';

const STORE_PHOTO_URL =
  'https://res.cloudinary.com/dai2g47e4/image/upload/v1797148259/WhatsApp_Image_2026-12-12_at_12.39.10_PM_lhho8b.jpg';
const FALLBACK_STORE_PHOTO =
  'https://images.unsplash.com/photo-1631549916768-4119b2e5f926?auto=format&fit=crop&q=80&w=800';

const ReviewsPage = () => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  return (
    <div className="bg-white">
      <SEO
        title="Customer Reviews & Ratings | Waqas Pharmacy Peshawar"
        description="Read verified patient reviews, ratings, and feedback about Waqas Pharmacy at Dabgari Garden Chowk, Peshawar. Share your own experience online."
        url="https://waqaspharmacy.com/reviews"
      />

      {/* Dedicated Reviews Page Hero Showcase */}
      <section className="relative overflow-hidden py-10 sm:py-14 bg-gradient-to-b from-slate-50 to-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0F766E] hover:text-[#115E59] bg-[#ECFEFF] px-3.5 py-2 rounded-xl border border-teal-100 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B]">
              <MapPin className="w-3.5 h-3.5 text-[#B91C1C]" />
              <span>Dabgari Garden Chowk, Peshawar</span>
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-4 sm:space-y-5"
            >
              <div className="inline-flex items-center gap-2 bg-red-50 text-[#B91C1C] border border-red-200 px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Verified Patient Feedback</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#0F172A] tracking-tight leading-tight">
                What Families Say About{' '}
                <span className="text-[#0F766E]">Waqas Pharmacy</span>
              </h1>

              <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-2xl font-medium">
                Since 2007, patients across Peshawar have trusted our licensed pharmacists for
                100% genuine medicines, honest pricing, and fast WhatsApp delivery. Read real
                customer reviews or share your visit experience below.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#write-review-form"
                  className="inline-flex items-center justify-center gap-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm px-6 py-3.5 rounded-xl shadow-md shadow-teal-900/15 transition-all"
                >
                  <span>Write a Review</span>
                </a>
                <a
                  href="https://wa.me/923349238785?text=Hello%20Waqas%20Pharmacy,%20I%20would%20like%20to%20inquire%20about%20medicines."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-sm px-6 py-3.5 rounded-xl shadow-md shadow-green-950/15 transition-all"
                >
                  <FaWhatsapp className="text-lg" />
                  <span>Order on WhatsApp</span>
                </a>
              </div>
            </motion.div>

            {/* Real Pharmacy Photo Showcase */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-lg p-2.5">
                <div className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-slate-100">
                  <img
                    src={STORE_PHOTO_URL}
                    alt="Waqas Pharmacy counter and licensed pharmacists serving customers in Peshawar"
                    className="w-full h-full object-cover object-[50%_35%]"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = FALLBACK_STORE_PHOTO;
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/80 via-transparent to-transparent" />
                  <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-sm border border-slate-100 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#B91C1C]" />
                    <span className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider">
                      Trusted Since 2007
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-amber-300">
                      Waqas Pharmacy
                    </p>
                    <p className="text-sm font-extrabold">
                      Genuine Stock & Licensed Pharmacist Desk
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive Reviews Summary, Form & Grid */}
      <ReviewsSection isStandalonePage />
    </div>
  );
};

export default ReviewsPage;
