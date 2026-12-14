import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { Box, Button, Container, Paper, Typography } from '@mui/material';
import GavelIcon from '@mui/icons-material/GavelOutlined';
import { SITE_NAME } from '../lib/pollUtils';

/** Shown instead of a poll that the moderation service removed. */
const RemovedPoll: React.FC<{ reason: string; isCreator: boolean }> = ({ reason, isCreator }) => (
  <>
    <Head>
      <title>{`Poll removed | ${SITE_NAME}`}</title>
      <meta name="robots" content="noindex" />
    </Head>
    <Container maxWidth="sm" sx={{ py: { xs: 6, sm: 10 } }}>
      <Paper sx={{ p: { xs: 3, sm: 5 }, borderRadius: 5, textAlign: 'center' }}>
        <GavelIcon sx={{ fontSize: 44, color: 'text.secondary' }} />
        <Typography variant="h5" fontWeight={800} mt={1.5}>
          This poll has been removed
        </Typography>
        <Typography color="text.secondary" mt={1}>
          It broke the {SITE_NAME} community guidelines: no hate, threats, harassment, sexual content or spam. Opinions on any side
          are always welcome.
        </Typography>
        {isCreator && (
          <Box mt={3} p={2} borderRadius={3} sx={{ bgcolor: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.25)', textAlign: 'left' }}>
            <Typography fontWeight={700} fontSize={14}>
              Only you can see this
            </Typography>
            <Typography fontSize={14} color="text.secondary" mt={0.5}>
              {reason ? `Reason: ${reason}` : 'Our automatic check flagged this poll.'} You can delete it in My polls and ask the question in a
              different way.
            </Typography>
          </Box>
        )}
        <Box mt={3} display="flex" gap={1.5} justifyContent="center" flexWrap="wrap">
          <Button component={Link} href="/" variant="contained">
            Browse polls
          </Button>
          {isCreator && (
            <Button component={Link} href="/mypolls" variant="outlined">
              My polls
            </Button>
          )}
        </Box>
      </Paper>
    </Container>
  </>
);

export default RemovedPoll;
