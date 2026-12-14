import React from 'react';
import { AppProps } from 'next/app';
import { useRouter } from 'next/router';
import { Plus_Jakarta_Sans } from 'next/font/google';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider, createTheme, responsiveFontSizes, alpha } from '@mui/material/styles';
import Head from 'next/head';
import { SITE_URL, siteCardPath } from '../lib/pollUtils';
import Header from '../components/Header';
import Footer from '../components/Footer';
import MobileNav from '../components/MobileNav';
import { SnackbarProvider } from '../context/SnackbarContext';
import { ProfileProvider } from '../context/ProfileContext';
import Onboarding from '../components/Onboarding';
import '../styles/globals.css';

const font = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], display: 'swap' });

const SAFFRON = '#FF9933';
const GREEN = '#22C55E';

let theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: SAFFRON, contrastText: '#1a0f00' },
    secondary: { main: GREEN },
    success: { main: GREEN },
    background: { default: '#0B0F1A', paper: '#131A2A' },
    text: { primary: '#F5F7FB', secondary: '#9AA4B8' },
    divider: 'rgba(255,255,255,0.08)',
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: `${font.style.fontFamily}, system-ui, sans-serif`,
    h1: { fontWeight: 800, letterSpacing: '-0.03em' },
    h2: { fontWeight: 800, letterSpacing: '-0.02em' },
    h3: { fontWeight: 800, letterSpacing: '-0.02em' },
    h4: { fontWeight: 700, letterSpacing: '-0.01em' },
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 700 },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none', border: '1px solid rgba(255,255,255,0.06)' },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, paddingInline: 18 },
        containedPrimary: {
          background: `linear-gradient(135deg, ${SAFFRON} 0%, #FFB566 100%)`,
          '&:hover': { background: `linear-gradient(135deg, #FF8A1A 0%, ${SAFFRON} 100%)` },
        },
      },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
    MuiTextField: { defaultProps: { variant: 'outlined' } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { backgroundColor: alpha('#ffffff', 0.03) },
      },
    },
    MuiDialog: {
      styleOverrides: { paper: { backgroundColor: '#131A2A' } },
    },
    MuiTooltip: { defaultProps: { arrow: true } },
  },
});

theme = responsiveFontSizes(theme);

function MyApp({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const bare = router.pathname.startsWith('/embed');

  return (
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
       <ProfileProvider>
        <CssBaseline />
        <div className={`${font.className}${bare ? '' : ' iv-has-mobile-nav'}`} style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
          {!bare && <Header />}
          <main style={{ flex: 1 }}>
            <Head>
              {/* Site-wide share defaults. Pages that set the same key (polls, home, categories) replace them. */}
              <meta key="og:site_name" property="og:site_name" content="Indian Votes" />
              <meta key="og:type" property="og:type" content="website" />
              <meta key="og:locale" property="og:locale" content="en_IN" />
              <meta key="og:image" property="og:image" content={`${SITE_URL}${siteCardPath('home')}`} />
              <meta key="twitter:card" name="twitter:card" content="summary_large_image" />
              <meta key="twitter:image" name="twitter:image" content={`${SITE_URL}${siteCardPath('home')}`} />
            </Head>
            <Component {...pageProps} />
          </main>
          {!bare && <Footer />}
          {!bare && <MobileNav />}
          {!bare && <Onboarding />}
        </div>
       </ProfileProvider>
      </SnackbarProvider>
    </ThemeProvider>
  );
}

export default MyApp;
