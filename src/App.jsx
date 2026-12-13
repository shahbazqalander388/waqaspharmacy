import React, { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import TopBar from './components/layout/TopBar';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import HeroSlider from './components/home/HeroSlider';
import TrustBadges from './components/home/TrustBadges';
import CategoryShowcase from './components/home/CategoryShowcase';
import Services from './pages/Services';
import WhyChooseUs from './pages/WhyChooseUs';
import ReviewsSection from './components/ReviewsSection';
import Contact from './pages/Contact';
import ReviewsPage from './pages/ReviewsPage';
import AdminReviews from './pages/AdminReviews';
import FloatingWhatsApp from './components/common/FloatingWhatsApp';
import SEO from './components/common/SEO';

const HomePage = () => {
  const location = useLocation();

  useEffect(() => {
    const targetId = location.state?.scrollTo || (location.hash ? location.hash.slice(1) : '');
    if (!targetId) return;

    const timer = setTimeout(() => {
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }, 80);

    return () => clearTimeout(timer);
  }, [location]);

  return (
    <>
      <SEO
        title="Waqas Pharmacy | 100% Genuine Certified Healthcare & Medicines Peshawar"
        description="Peshawar's trusted pharmacy & healthcare superstore since 2007. 100% genuine certified medicines, vitamins, baby care, and medical devices with direct WhatsApp ordering."
      />

      {/* 3. Hero Carousel */}
      <HeroSlider />

      {/* 4. 4 Trust Badges */}
      <TrustBadges />

      {/* 5. Medicine Categories Showcase */}
      <CategoryShowcase />

      {/* 6. Comprehensive Healthcare Services */}
      <Services />

      {/* 7. Why Choose Waqas Pharmacy */}
      <WhyChooseUs />

      {/* 8. Customer Reviews & Ratings */}
      <ReviewsSection showFullPageLink />

      {/* 9. Contact, Store Timings, Location Map & WhatsApp Desk */}
      <Contact />
    </>
  );
};

function App() {
  return (
    <div className="flex flex-col min-h-screen bg-white text-[#0F172A] overflow-x-clip selection:bg-red-100 selection:text-red-900">
      {/* Sticky Upper Navbar (TopBar + Header) */}
      <div className="sticky top-0 z-50 w-full shadow-md">
        <TopBar />
        <Header />
      </div>

      {/* Main Content Area */}
      <main className="flex-grow">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/admin" element={<AdminReviews />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>

      {/* Clean Professional Footer */}
      <Footer />

      {/* Floating WhatsApp Button */}
      <FloatingWhatsApp />
    </div>
  );
}

export default App;
