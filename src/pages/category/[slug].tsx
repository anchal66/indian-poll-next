// SEO landing page per category, e.g. /category/cricket
import React from 'react';
import type { GetStaticPaths, GetStaticProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { Box, Breadcrumbs, Button, Chip, Container, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PollCard from '../../components/PollCard';
import { fetchPollsByCategory } from '../../lib/firestoreRest';
import { compactNumber, SITE_NAME, SITE_URL } from '../../lib/pollUtils';
import { CATEGORIES, CATEGORY_INTROS, categoryFromSlug, categorySlug, type Poll } from '../../types/poll';

interface Props {
  category: string;
  polls: Poll[];
}

const CategoryPage: React.FC<Props> = ({ category, polls }) => {
  const url = `${SITE_URL}/category/${categorySlug(category)}`;
  const intro = CATEGORY_INTROS[category] || `Vote in the latest ${category.toLowerCase()} polls and see live results from across India.`;
  const title = `${category} Polls India – Vote & See Live Results | ${SITE_NAME}`;
  const votes = polls.reduce((s, p) => s + p.totalVoters, 0);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: `${category} polls`, item: url },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${category} polls`,
      description: intro,
      url,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: polls.slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}/${p.url}`, name: p.title })),
      },
    },
  ];

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={intro} />
        <link rel="canonical" href={url} />
        <meta key="og:title" property="og:title" content={`${category} polls | ${SITE_NAME}`} />
        <meta key="og:description" property="og:description" content={intro} />
        <meta key="og:url" property="og:url" content={url} />
        {polls[0] && <meta key="og:image" property="og:image" content={`${SITE_URL}/api/og/${polls[0].url}?format=card`} />}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </Head>
      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
        <Breadcrumbs sx={{ mb: 2 }}>
          <Link href="/">Home</Link>
          <Typography color="text.primary">{category}</Typography>
        </Breadcrumbs>
        <Typography variant="h2" component="h1" sx={{ fontSize: { xs: 34, md: 48 } }}>
          {category} polls
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: 760, fontSize: 18 }}>
          {intro}
        </Typography>
        <Typography color="text.secondary" variant="body2" mt={1}>
          {polls.length} polls · {compactNumber(votes)} votes
        </Typography>

        <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }} gap={2.5} mt={4}>
          {polls.map((p) => (
            <PollCard key={p.id} poll={p} />
          ))}
        </Box>
        {polls.length === 0 && (
          <Box textAlign="center" py={8}>
            <Typography variant="h6">No {category.toLowerCase()} polls yet</Typography>
            <Button component={Link} href="/create" variant="contained" startIcon={<AddIcon />} sx={{ mt: 2 }}>
              Create the first one
            </Button>
          </Box>
        )}

        <Typography variant="h5" component="h2" mt={8} mb={2}>
          More categories
        </Typography>
        <Box display="flex" gap={1} flexWrap="wrap">
          {CATEGORIES.filter((c) => c !== category).map((c) => (
            <Chip key={c} label={`${c} polls`} component={Link} href={`/category/${categorySlug(c)}`} clickable variant="outlined" />
          ))}
        </Box>
      </Container>
    </>
  );
};

export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' });

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const category = categoryFromSlug(String(params?.slug || ''));
  if (!category) return { notFound: true };
  let polls: Poll[] = [];
  try {
    polls = (await fetchPollsByCategory(category)).sort((a, b) => b.totalVoters - a.totalVoters);
  } catch (e) {
    console.error('category page: could not load polls', e);
  }
  return { props: { category, polls }, revalidate: 120 };
};

export default CategoryPage;
