import React from 'react';
import Link from 'next/link';
import { Box, Container, Typography } from '@mui/material';

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();
  return (
    <Box component="footer" sx={{ py: 3, mt: 6, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <Container
        maxWidth="lg"
        sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
      >
        <Typography variant="body2" color="text.secondary">
          IndianVotes.com © {currentYear} · Made in India 🇮🇳
        </Typography>
        <Box display="flex" gap={2}>
          <Typography component={Link} href="/" variant="body2" color="text.secondary">
            Explore
          </Typography>
          <Typography component={Link} href="/create" variant="body2" color="text.secondary">
            Create a poll
          </Typography>
          <Typography
            component="a"
            href="https://github.com/anchal66/indian-poll-next"
            target="_blank"
            rel="noopener"
            variant="body2"
            color="text.secondary"
          >
            Open source
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;
