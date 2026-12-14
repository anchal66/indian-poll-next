import React from 'react';
import { Box } from '@mui/material';
import LegalPage, { A, Callout, P, type LegalSection } from '../components/LegalPage';

const Row: React.FC<{ name: string; purpose: string; kept: string }> = ({ name, purpose, kept }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '180px minmax(0, 1fr) 120px' },
      gap: { xs: 0.25, sm: 2 },
      py: 1.5,
      borderTop: '1px solid rgba(255,255,255,.06)',
      fontSize: 15,
      color: 'rgba(245,247,251,.86)',
    }}
  >
    <Box fontWeight={700} color="text.primary" sx={{ wordBreak: 'break-word' }}>
      {name}
    </Box>
    <Box>{purpose}</Box>
    <Box color="text.secondary">{kept}</Box>
  </Box>
);

const sections: LegalSection[] = [
  {
    id: 'what',
    title: 'Cookies and browser storage',
    body: (
      <P>
        Cookies and browser storage (such as localStorage and IndexedDB) are small pieces of data a website saves in your browser. Indian Votes uses them
        only for things the site needs to work. We don&apos;t use advertising, analytics or tracking cookies, and we don&apos;t let other companies track you
        through our site.
      </P>
    ),
  },
  {
    id: 'list',
    title: 'What we store',
    body: (
      <Box mb={2}>
        <Row name="Sign-in session" purpose="Keeps you signed in (stored by Firebase Authentication)." kept="Until you sign out" />
        <Row name="Your votes on this device" purpose="Remembers which polls you voted on, so the page shows your vote straight away." kept="Until you clear it" />
        <Row name="Vote confirmation" purpose="Remembers if you chose “Don’t ask me again” for the vote confirmation." kept="Until you clear it" />
        <Row name="Approximate location" purpose="Your state or country for the current visit, so we don’t look it up on every vote." kept="Until you close the tab" />
        <Row name="Google sign-in" purpose="Google sets its own cookies on its sign-in pages when you sign in." kept="Set by Google" />
      </Box>
    ),
  },
  {
    id: 'choices',
    title: 'Your choices',
    body: (
      <P>
        Because everything we store is needed for the site to work, there is nothing to switch off. You can clear it any time in your browser&apos;s settings;
        you will then be signed out. See our <A href="/privacy">Privacy Policy</A> for how we handle personal data.
      </P>
    ),
  },
];

const Cookies: React.FC = () => (
  <LegalPage
    title="Cookie Policy"
    description="Indian Votes uses only the cookies and browser storage it needs to work. No ads, no tracking."
    intro={
      <Callout>
        <P>
          <b>In short:</b> no advertising or tracking cookies. We only store what keeps you signed in and remembers your votes on this device.
        </P>
      </Callout>
    }
    sections={sections}
  />
);

export default Cookies;
