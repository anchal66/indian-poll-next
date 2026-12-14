// Shared layout for the Terms, Privacy Policy, Guidelines, Cookies and Contact pages:
// a calm reading column, a contents list (sticky on desktop, folding on phones) and links to the other policies.
import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Box, ButtonBase, Chip, Collapse, Container, Paper, Typography } from '@mui/material';
import ExpandIcon from '@mui/icons-material/ExpandMoreRounded';
import MailIcon from '@mui/icons-material/MailOutlineRounded';
import { SITE_URL } from '../lib/pollUtils';
import { CONTACT_EMAIL, LEGAL_UPDATED } from '../lib/legal';

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

export const LEGAL_PAGES = [
  { href: '/terms', label: 'Terms of Service' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/guidelines', label: 'Community Guidelines' },
  { href: '/cookies', label: 'Cookie Policy' },
  { href: '/contact', label: 'Contact & Grievances' },
];

interface Props {
  title: string;
  /** Short text for search results and the page header. */
  description: string;
  intro?: React.ReactNode;
  sections: LegalSection[];
  /** Hide the "last updated" line (e.g. on the contact page). */
  undated?: boolean;
}

/** Paragraph, list and link styles for the policy text. */
export const P: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography component="p" sx={{ color: 'rgba(245,247,251,.86)', fontSize: 16, lineHeight: 1.75, mb: 1.75 }}>
    {children}
  </Typography>
);
export const UL: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box component="ul" sx={{ pl: 2.75, my: 0, mb: 1.75, color: 'rgba(245,247,251,.86)', '& li': { fontSize: 16, lineHeight: 1.7, mb: 0.75 }, '& li::marker': { color: 'primary.main' } }}>
    {children}
  </Box>
);
export const A: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) =>
  href.startsWith('/') ? (
    <Box component={Link} href={href} sx={{ color: 'primary.main', fontWeight: 600, '&:hover': { textDecoration: 'underline' } }}>
      {children}
    </Box>
  ) : (
    <Box component="a" href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer" sx={{ color: 'primary.main', fontWeight: 600, wordBreak: 'break-word', '&:hover': { textDecoration: 'underline' } }}>
      {children}
    </Box>
  );
/** A highlighted plain-language summary. */
export const Callout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Paper sx={{ p: { xs: 2, sm: 2.5 }, mb: 2, borderRadius: '18px', bgcolor: 'rgba(255,153,51,.06)', borderColor: 'rgba(255,153,51,.22)' }}>{children}</Paper>
);

const LegalPage: React.FC<Props> = ({ title, description, intro, sections, undated }) => {
  const { pathname } = useRouter();
  const [tocOpen, setTocOpen] = useState(false);
  const url = `${SITE_URL}${pathname}`;

  const toc = (
    <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, counterReset: 'toc' }}>
      {sections.map((s) => (
        <Box component="li" key={s.id} sx={{ counterIncrement: 'toc' }}>
          <Box
            component="a"
            href={`#${s.id}`}
            onClick={() => setTocOpen(false)}
            sx={{
              display: 'flex',
              gap: 1,
              py: 0.6,
              px: 1,
              borderRadius: 1.5,
              fontSize: 14,
              color: 'text.secondary',
              lineHeight: 1.4,
              '&::before': { content: 'counter(toc)', minWidth: 18, color: 'rgba(255,255,255,.3)', fontVariantNumeric: 'tabular-nums' },
              '&:hover': { color: 'text.primary', bgcolor: 'rgba(255,255,255,.04)' },
            }}
          >
            {s.title}
          </Box>
        </Box>
      ))}
    </Box>
  );

  return (
    <>
      <Head>
        <title>{`${title} | Indian Votes`}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={`${title} | Indian Votes`} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={url} />
      </Head>

      <Box sx={{ borderBottom: '1px solid rgba(255,255,255,.06)', background: 'radial-gradient(900px 260px at 15% 0%, rgba(255,153,51,.12), transparent 70%)' }}>
        <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
          <Typography variant="overline" color="primary.main" fontWeight={800} letterSpacing=".12em">
            Indian Votes · Legal
          </Typography>
          <Typography component="h1" fontWeight={800} fontSize={{ xs: 30, sm: 40 }} lineHeight={1.15} letterSpacing="-0.02em" mt={0.5}>
            {title}
          </Typography>
          <Typography color="text.secondary" mt={1.25} maxWidth={720} fontSize={{ xs: 16, sm: 17 }}>
            {description}
          </Typography>
          {!undated && (
            <Typography variant="body2" color="text.secondary" mt={1.5}>
              Last updated: <b>{LEGAL_UPDATED}</b>
            </Typography>
          )}
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
        <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', md: '240px minmax(0, 1fr)' }} gap={{ xs: 2, md: 6 }} alignItems="start">
          <Box component="aside" sx={{ position: { md: 'sticky' }, top: { md: 88 } }}>
            {/* Phones: folding contents */}
            <Paper sx={{ display: { xs: 'block', md: 'none' }, borderRadius: 3, overflow: 'hidden' }}>
              <ButtonBase onClick={() => setTocOpen((o) => !o)} sx={{ width: '100%', justifyContent: 'space-between', px: 2, py: 1.5 }} aria-expanded={tocOpen}>
                <Typography fontWeight={700}>On this page</Typography>
                <ExpandIcon sx={{ transform: tocOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
              </ButtonBase>
              <Collapse in={tocOpen}>
                <Box px={1} pb={1.5}>
                  {toc}
                </Box>
              </Collapse>
            </Paper>
            <Box display={{ xs: 'none', md: 'block' }} className="iv-thin-scroll" sx={{ maxHeight: 'calc(100vh - 110px)', overflowY: 'auto', pr: 1 }}>
              <Typography variant="overline" color="text.secondary" fontWeight={800} px={1}>
                On this page
              </Typography>
              {toc}
            </Box>
          </Box>

          <Box component="article" maxWidth={760} minWidth={0}>
            {intro && <Box mb={3}>{intro}</Box>}
            {sections.map((s, i) => (
              <Box component="section" key={s.id} id={s.id} sx={{ scrollMarginTop: 88, mb: 4.5 }}>
                <Typography component="h2" fontWeight={800} fontSize={{ xs: 20, sm: 22 }} mb={1.5} display="flex" gap={1.25} alignItems="baseline">
                  <Box component="span" color="primary.main" fontSize={15} fontWeight={800} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {String(i + 1).padStart(2, '0')}
                  </Box>
                  {s.title}
                </Typography>
                {s.body}
              </Box>
            ))}

            <Paper sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: '18px', display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <MailIcon color="primary" />
              <Box flex={1} minWidth={200}>
                <Typography fontWeight={800}>Questions?</Typography>
                <Typography color="text.secondary" variant="body2" mt={0.25}>
                  Write to <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A> or see <A href="/contact">Contact &amp; Grievances</A>.
                </Typography>
              </Box>
            </Paper>

            <Box display="flex" flexWrap="wrap" gap={1} mt={3}>
              {LEGAL_PAGES.filter((p) => p.href !== pathname).map((p) => (
                <Chip key={p.href} label={p.label} component={Link} href={p.href} clickable variant="outlined" />
              ))}
            </Box>
          </Box>
        </Box>
      </Container>
    </>
  );
};

export default LegalPage;
