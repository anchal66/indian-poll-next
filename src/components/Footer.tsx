import React from 'react';
import Link from 'next/link';
import { Box, Container, Typography } from '@mui/material';

const LINKS: [string, string][] = [
  ['Explore', '/'],
  ['Create a poll', '/create'],
  ['Guidelines', '/guidelines'],
  ['Terms', '/terms'],
  ['Privacy', '/privacy'],
  ['Cookies', '/cookies'],
  ['Contact', '/contact'],
];

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();
  return (
    <Box component="footer" sx={{ py: 3, mt: 6, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <Container maxWidth="lg" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Typography variant="body2" color="text.secondary">
          IndianVotes.com © {currentYear} · Made in India 🇮🇳
        </Typography>
        <Box component="nav" aria-label="Footer" display="flex" columnGap={2} rowGap={0.75} flexWrap="wrap">
          {LINKS.map(([label, href]) => (
            <Typography key={href} component={Link} href={href} variant="body2" color="text.secondary" sx={{ '&:hover': { color: 'text.primary' } }}>
              {label}
            </Typography>
          ))}
          <Typography
            component="a"
            href="https://github.com/anchal66/indian-poll-next"
            target="_blank"
            rel="noopener"
            variant="body2"
            color="text.secondary"
            sx={{ '&:hover': { color: 'text.primary' } }}
          >
            Open source
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;
