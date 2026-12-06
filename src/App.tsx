import { lazy, Suspense, useEffect, useState } from 'react';
import './App.scss';
import Header from './components/Navigation/Header/Header';
import Footer from './components/Footer/Footer';
import ArticleList from './components/Articles/ArticleList/ArticleList';
import OfflineLibrary from './components/Articles/OfflineLibrary/OfflineLibrary';
import { Show, useAuth } from "@clerk/react";
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { SearchProvider } from './providers/searchProvider';
import { CollectionAnimationProvider } from './context/collectionAnimationContext';
import { ToastProvider } from './context/toastContext';
import { AudioProvider } from './context/audioContext';
import { useTheme } from './hooks/useTheme';
import HeroPage from './components/Pages/HeroPage/HeroPage';
import AnalyticsProvider from './providers/AnalyticsProvider';
import CommandPalette from './components/CommandPalette/CommandPalette';
import KeyboardShortcuts from './components/CommandPalette/KeyboardShortcuts';
import GlobalCommands from './components/CommandPalette/GlobalCommands';
import { CommandProvider } from './context/commandContext';
import GlobalAudioPlayer from './components/Audio/GlobalAudioPlayer/GlobalAudioPlayer';
import LoadingSpinner from './components/Common/LoadingSpinner/LoadingSpinner';

// Route-level code splitting for secondary and heavy views
const ArticleReader = lazy(() => import('./components/Articles/ArticleReader/ArticleReader'));
const ArchivedArticles = lazy(() => import('./components/Articles/ArchivedArticles/ArchivedArticles'));
const BookmarkedArticles = lazy(() => import('./components/Articles/BookmarkedArticles/BookmarkedArticles'));
const CollectionsList = lazy(() => import('./components/Collections/CollectionsList/CollectionsList'));
const CollectionView = lazy(() => import('./components/Collections/CollectionView/CollectionView'));
const AboutPage = lazy(() => import('./components/Pages/StaticPages/AboutPage/AboutPage'));
const ContactPage = lazy(() => import('./components/Pages/StaticPages/ContactPage/ContactPage'));
const PrivacyPage = lazy(() => import('./components/Pages/StaticPages/PrivacyPage/PrivacyPage'));
const TermsPage = lazy(() => import('./components/Pages/StaticPages/TermsPage/TermsPage'));
const FAQPage = lazy(() => import('./components/Pages/StaticPages/FAQPage/FAQPage'));
const ReportAbusePage = lazy(() => import('./components/Pages/StaticPages/ReportAbusePage'));
const ExportPage = lazy(() => import('./components/Pages/ExportPage/ExportPage'));
const DiscoverPage = lazy(() => import('./components/Pages/DiscoverPage/DiscoverPage'));
const FeedsPage = lazy(() => import('./components/Pages/FeedsPage/FeedsPage'));
const ImportPage = lazy(() => import('./components/Pages/ImportPage/ImportPage'));
const BulkImporter = lazy(() => import('./components/Developer/BulkImporter/BulkImporter'));
const AIPlayground = lazy(() => import('./components/Developer/AIPlayground/AIPlayground'));
const PricingPage = lazy(() => import('./components/Pages/PricingPage/PricingPage'));
const BillingReturnPage = lazy(() => import('./components/Pages/BillingReturnPage/BillingReturnPage'));
const Settings = lazy(() => import('./components/Pages/Settings/Settings'));
const AdminPage = lazy(() => import('./components/Admin/AdminPage/AdminPage'));
const ResearchPage = lazy(() => import('./components/Pages/ResearchPage/ResearchPage'));

function App() {
  const { theme } = useTheme();
  const { isLoaded: isClerkLoaded } = useAuth();
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const showOfflineFallback = isOffline && !isClerkLoaded;
  return (
    <ToastProvider>
      <AudioProvider>
        <CollectionAnimationProvider>
          <SearchProvider>
            <BrowserRouter>
              <AnalyticsProvider>
                <CommandProvider>
                  <GlobalAudioPlayer />
                  <GlobalCommands />
                  <CommandPalette />
                  <KeyboardShortcuts />
                  <div className={`app ${theme}`}>
                    <div className="layout-container">
                      <Header />
                      <main className="main-content">
                        <div className="content-container">
                          <Suspense fallback={<LoadingSpinner size="medium" label="Loading..." />}>
                          <Routes>
                            <Route path="/about" element={<AboutPage />} />
                            <Route path="/contact" element={<ContactPage />} />
                            <Route path="/privacy" element={<PrivacyPage />} />
                            <Route path="/terms" element={<TermsPage />} />
                            <Route path="/faq" element={<FAQPage />} />
                            <Route path="/pricing" element={<PricingPage />} />
                            <Route path="/report-abuse" element={<ReportAbusePage />} />
                            <Route path="*" element={
                              showOfflineFallback ? (
                                <Routes>
                                  <Route path="/article/:articleId" element={<ArticleReader />} />
                                  <Route path="*" element={<OfflineLibrary />} />
                                </Routes>
                              ) : (
                                <>
                                  <Show when="signed-in">
                                    <Routes>
                                      <Route path="/" element={isOffline ? <OfflineLibrary /> : <ArticleList />} />
                                      <Route path="/articles" element={isOffline ? <OfflineLibrary /> : <ArticleList />} />
                                      <Route path="/offline" element={<OfflineLibrary />} />
                                      <Route path="/archive" element={<ArchivedArticles />} />
                                      <Route path="/bookmarks" element={<BookmarkedArticles />} />
                                      <Route path="/article/:articleId" element={<ArticleReader />} />
                                      <Route path="/collections" element={<CollectionsList />} />
                                      <Route path="/collections/:collectionId" element={<CollectionView />} />
                                      <Route path="/export" element={<ExportPage />} />
                                      <Route path="/discover" element={<DiscoverPage />} />
                                      <Route path="/research" element={<ResearchPage />} />
                                      <Route path="/feeds" element={<FeedsPage />} />
                                      <Route path="/import" element={<ImportPage />} />
                                      <Route path="/dev/import" element={<BulkImporter />} />
                                      <Route path="/dev/ai" element={<AIPlayground />} />
                                      <Route path="/billing/return" element={<BillingReturnPage />} />
                                      <Route path="/settings" element={<Settings />} />
                                      <Route path="/admin" element={<AdminPage />} />
                                      <Route path="/hero-page" element={<HeroPage />} />
                                    </Routes>
                                  </Show>
                                  <Show when="signed-out">
                                    <HeroPage />
                                  </Show>
                                </>
                              )
                            } />
                          </Routes>
                          </Suspense>
                        </div>
                      </main>
                      <Footer />
                    </div>
                  </div>
                </CommandProvider>
              </AnalyticsProvider>
            </BrowserRouter>
          </SearchProvider>
        </CollectionAnimationProvider>
      </AudioProvider>
    </ToastProvider>
  );
}

export default App;
