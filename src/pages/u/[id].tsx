// Public profile: /u/<username> (also reachable as /u/<uid>, which is how posts link to their author).
import React, { useEffect, useMemo, useState } from 'react';
import type { GetStaticPaths, GetStaticProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Alert, Avatar, Box, Button, Container, IconButton, Tooltip, Typography } from '@mui/material';
import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import LinkIcon from '@mui/icons-material/LinkRounded';
import CalendarIcon from '@mui/icons-material/CalendarMonthOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import AddIcon from '@mui/icons-material/Add';
import ShareIcon from '../../components/ShareIcon';
import FeedPost from '../../components/FeedPost';
import SocialIcon from '../../components/SocialIcon';
import { useProfile } from '../../context/ProfileContext';
import { useSnackbar } from '../../context/SnackbarContext';
import { useAuth } from '../../services/authService';
import { subscribeProfile } from '../../services/profileService';
import { getMyPolls } from '../../services/pollService';
import { fetchPollsByCreator, fetchProfileDoc, fetchUsernameOwner } from '../../lib/firestoreRest';
import { displayUrl, joinedLabel, looksLikeUid, normalizeProfile, profilePath } from '../../lib/profileUtils';
import { compactNumber, isHidden, SITE_NAME, SITE_URL } from '../../lib/pollUtils';
import { LINK_SITES, type Profile } from '../../types/profile';
import type { Poll } from '../../types/poll';

interface Props {
  profile: Profile;
  /** False for people who posted before profiles existed (name and photo come from their polls). */
  hasProfile: boolean;
  polls: Poll[];
}

/** A banner colour of its own for every profile, from the saffron–white–green family. */
const banner = (uid: string) => {
  const h = [...uid].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const looks = [
    ['#FF9933', '#FFB566', '#22C55E'],
    ['#FF7A1A', '#F5C26B', '#3B82F6'],
    ['#22C55E', '#14B8A6', '#FF9933'],
    ['#A855F7', '#FF9933', '#FFB566'],
    ['#EC4899', '#FF9933', '#F5C26B'],
    ['#3B82F6', '#22C55E', '#FF9933'],
  ][h % 6];
  return `linear-gradient(${120 + (h % 60)}deg, ${looks[0]} 0%, ${looks[1]} 55%, ${looks[2]} 100%)`;
};

const Stat: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <Typography variant="body2" color="text.secondary">
    <Box component="span" color="text.primary" fontWeight={800}>
      {value}
    </Box>{' '}
    {label}
  </Typography>
);

const ProfilePage: React.FC<Props> = ({ profile: initial, hasProfile, polls: initialPolls }) => {
  const router = useRouter();
  const { googleSignIn } = useAuth();
  const { user } = useProfile();
  const { showMessage } = useSnackbar();
  const [profile, setProfile] = useState(initial);
  const [polls, setPolls] = useState(initialPolls);
  const isMe = !!user && user.uid === profile.uid;

  useEffect(() => setProfile(initial), [initial]);
  useEffect(() => setPolls(initialPolls), [initialPolls]);
  // Live: edits show at once, and the owner also sees their newest polls.
  useEffect(() => (hasProfile ? subscribeProfile(initial.uid, (p) => p && setProfile(p)) : undefined), [initial.uid, hasProfile]);
  useEffect(() => {
    getMyPolls(initial.uid)
      .then((all) => setPolls(all.filter((p) => !isHidden(p))))
      .catch(() => undefined);
  }, [initial.uid]);

  // People arrive at /u/<uid> from posts; show the @username address instead.
  useEffect(() => {
    if (profile.username && router.query.id !== profile.username) {
      router.replace(`/u/[id]`, profilePath(profile.username), { shallow: true, scroll: false });
    }
  }, [profile.username, router]);

  const hidden = profile.mod === 'hidden';
  const votes = useMemo(() => polls.reduce((s, p) => s + p.totalVoters, 0), [polls]);
  const links = hidden ? [] : LINK_SITES.filter((s) => profile.links[s.key]);
  const canonical = `${SITE_URL}${profilePath(profile.username || profile.uid)}`;
  const handle = profile.username ? `@${profile.username}` : '';
  const title = `${profile.name}${handle ? ` (${handle})` : ''} | ${SITE_NAME}`;
  const description =
    (!hidden && profile.bio) ||
    `${profile.name} on Indian Votes, India's opinion social media. ${polls.length} polls · ${compactNumber(votes)} votes. See what they're asking India.`;
  const photo = hidden ? '' : profile.photo;

  const share = async () => {
    const url = `${SITE_URL}${profilePath(profile.username || profile.uid)}`;
    try {
      if (navigator.share) await navigator.share({ title: `${profile.name} on Indian Votes`, url });
      else {
        await navigator.clipboard.writeText(url);
        showMessage('Profile link copied', 'success');
      }
    } catch {
      /* closed */
    }
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: canonical,
    ...(profile.createdAt ? { dateCreated: new Date(profile.createdAt).toISOString() } : {}),
    mainEntity: {
      '@type': 'Person',
      name: profile.name,
      ...(profile.username ? { alternateName: handle, identifier: profile.username } : {}),
      ...(photo ? { image: photo } : {}),
      ...(!hidden && profile.bio ? { description: profile.bio } : {}),
      ...(links.length || (!hidden && profile.website)
        ? { sameAs: [...links.map((s) => s.url(profile.links[s.key]!)), ...(!hidden && profile.website ? [profile.website] : [])] }
        : {}),
      interactionStatistic: { '@type': 'InteractionCounter', interactionType: 'https://schema.org/WriteAction', userInteractionCount: polls.length },
    },
  };

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description.slice(0, 300)} />
        <link rel="canonical" href={canonical} />
        {(profile.privacy.noindex || hidden || (!hasProfile && polls.length === 0)) && <meta name="robots" content="noindex" />}
        <meta key="og:type" property="og:type" content="profile" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description.slice(0, 200)} />
        <meta property="og:url" content={canonical} />
        {profile.username && <meta property="profile:username" content={profile.username} />}
        {photo && <meta key="og:image" property="og:image" content={photo} />}
        {photo && <meta key="twitter:card" name="twitter:card" content="summary" />}
        {photo && <meta key="twitter:image" name="twitter:image" content={photo} />}
        <meta name="twitter:title" content={title} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      </Head>

      <Container maxWidth="sm" disableGutters sx={{ maxWidth: { sm: 680 }, pt: { xs: 0, sm: 3 }, pb: 4 }}>
        <Box
          component="section"
          sx={{
            bgcolor: 'background.paper',
            borderRadius: { xs: 0, sm: 5 },
            border: { sm: '1px solid rgba(255,255,255,0.06)' },
            borderBottom: '1px solid rgba(255,255,255,0.06)',
            overflow: 'hidden',
          }}
        >
          <Box sx={{ height: { xs: 112, sm: 150 }, background: banner(profile.uid), position: 'relative' }}>
            <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 40%, rgba(19,26,42,.55) 100%)' }} />
          </Box>

          <Box px={{ xs: 2, sm: 3 }} pb={2.5}>
            <Box display="flex" alignItems="flex-end" justifyContent="space-between" gap={1} mt={{ xs: '-44px', sm: '-56px' }}>
              <Avatar
                src={photo || undefined}
                alt={profile.name}
                sx={{
                  width: { xs: 88, sm: 112 },
                  height: { xs: 88, sm: 112 },
                  fontSize: { xs: 36, sm: 44 },
                  fontWeight: 800,
                  border: '4px solid #131A2A',
                  bgcolor: '#2A3550',
                  position: 'relative',
                }}
              >
                {profile.name[0]?.toUpperCase()}
              </Avatar>
              <Box display="flex" gap={1} pb={0.5}>
                <Tooltip title="Share profile">
                  <IconButton onClick={share} aria-label="Share profile" sx={{ border: '1px solid rgba(255,255,255,.16)' }}>
                    <ShareIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                {isMe && (
                  <Button component={Link} href="/settings?tab=profile" variant="outlined" color="inherit" startIcon={<EditIcon />} sx={{ borderColor: 'rgba(255,255,255,.24)' }}>
                    Edit profile
                  </Button>
                )}
              </Box>
            </Box>

            <Box mt={1.5} minWidth={0}>
              <Typography component="h1" fontWeight={800} fontSize={{ xs: 22, sm: 26 }} lineHeight={1.2} sx={{ wordBreak: 'break-word' }}>
                {profile.name}
                {!hidden && profile.pronouns && (
                  <Typography component="span" color="text.secondary" fontWeight={500} fontSize={15} ml={1}>
                    {profile.pronouns}
                  </Typography>
                )}
              </Typography>
              {handle && (
                <Typography color="text.secondary" fontSize={15}>
                  {handle}
                </Typography>
              )}
            </Box>

            {hidden && (
              <Alert severity="warning" sx={{ mt: 2 }} action={isMe ? <Button color="inherit" component={Link} href="/settings?tab=profile">Edit</Button> : undefined}>
                {isMe
                  ? `Parts of your profile are hidden: ${profile.modReason || 'it breaks the community guidelines'}. Edit it to show them again.`
                  : 'Parts of this profile are hidden because they break the community guidelines.'}
              </Alert>
            )}

            {!hidden && profile.bio && (
              <Typography mt={1.5} sx={{ whiteSpace: 'pre-line', wordBreak: 'break-word', overflowWrap: 'anywhere', fontSize: 15.5, lineHeight: 1.5 }}>
                {profile.bio}
              </Typography>
            )}

            <Box display="flex" flexWrap="wrap" columnGap={2} rowGap={0.75} mt={1.5} color="text.secondary">
              {!hidden && profile.location && (
                <Box display="flex" alignItems="center" gap={0.5} minWidth={0}>
                  <PlaceIcon sx={{ fontSize: 18 }} />
                  <Typography variant="body2" noWrap>
                    {profile.location}
                  </Typography>
                </Box>
              )}
              {!hidden && profile.website && (
                <Box display="flex" alignItems="center" gap={0.5} minWidth={0} maxWidth="100%">
                  <LinkIcon sx={{ fontSize: 18 }} />
                  <Typography
                    component="a"
                    href={profile.website}
                    target="_blank"
                    rel="nofollow ugc noopener noreferrer"
                    variant="body2"
                    color="primary.main"
                    fontWeight={600}
                    noWrap
                    sx={{ '&:hover': { textDecoration: 'underline' } }}
                  >
                    {displayUrl(profile.website)}
                  </Typography>
                </Box>
              )}
              {profile.createdAt > 0 && (
                <Box display="flex" alignItems="center" gap={0.5}>
                  <CalendarIcon sx={{ fontSize: 18 }} />
                  <Typography variant="body2">{joinedLabel(profile.createdAt)}</Typography>
                </Box>
              )}
            </Box>

            <Box display="flex" alignItems="center" justifyContent="space-between" gap={1.5} flexWrap="wrap" mt={2}>
              <Box display="flex" gap={2.5}>
                <Stat value={compactNumber(polls.length)} label={polls.length === 1 ? 'poll' : 'polls'} />
                <Stat value={compactNumber(votes)} label={votes === 1 ? 'vote received' : 'votes received'} />
              </Box>
              {links.length > 0 && (
                <Box display="flex" gap={0.5} ml={-0.75}>
                  {links.map((s) => (
                    <Tooltip key={s.key} title={`${s.label}: ${profile.links[s.key]}`}>
                      <IconButton
                        component="a"
                        href={s.url(profile.links[s.key]!)}
                        target="_blank"
                        rel="nofollow ugc noopener noreferrer me"
                        aria-label={`${profile.name} on ${s.label}`}
                        size="small"
                        sx={{ color: 'text.secondary', bgcolor: 'rgba(255,255,255,.05)', '&:hover': { color: 'text.primary', bgcolor: 'rgba(255,255,255,.1)' } }}
                      >
                        <SocialIcon site={s.key} sx={{ fontSize: 18 }} />
                      </IconButton>
                    </Tooltip>
                  ))}
                </Box>
              )}
            </Box>
          </Box>

          <Box display="flex" sx={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <Box flex={1} textAlign="center" py={1.5} sx={{ fontWeight: 800, position: 'relative' }}>
              Polls
              <Box sx={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 56, height: 3, borderRadius: 2, bgcolor: 'primary.main' }} />
            </Box>
          </Box>
        </Box>

        <Box display="flex" flexDirection="column" gap={{ xs: 1, sm: 2 }} mt={{ xs: 1, sm: 2 }}>
          {polls.map((p) => (
            <FeedPost key={p.id} poll={p} user={user} onRequireSignIn={googleSignIn} onError={(m) => showMessage(m, 'error')} />
          ))}
        </Box>
        {polls.length === 0 && (
          <Box textAlign="center" py={8} px={3}>
            <Typography variant="h6" fontWeight={800}>
              {isMe ? 'Ask India your first question' : `${profile.name} hasn’t posted a poll yet`}
            </Typography>
            <Typography color="text.secondary" mt={0.5}>
              {isMe ? 'Your polls will show up here for everyone to vote on.' : 'Their polls will show up here.'}
            </Typography>
            {isMe && (
              <Button component={Link} href="/create" variant="contained" startIcon={<AddIcon />} sx={{ mt: 2.5 }}>
                Create a poll
              </Button>
            )}
          </Box>
        )}
      </Container>
    </>
  );
};

export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' });

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const id = String(params?.id || '');
  try {
    let uid: string | null = null;
    if (/^[a-z0-9_]{3,15}$/.test(id)) uid = await fetchUsernameOwner(id);
    else if (/^[A-Za-z0-9_]{3,15}$/.test(id)) {
      // Usernames are lowercase: send /u/Priya to /u/priya.
      return { redirect: { destination: profilePath(id.toLowerCase()), permanent: true } };
    }
    if (!uid && looksLikeUid(id)) uid = id;
    if (!uid) return { notFound: true, revalidate: 60 };

    const [doc, polls] = await Promise.all([fetchProfileDoc(uid), fetchPollsByCreator(uid)]);
    if (doc) {
      return { props: { profile: normalizeProfile(uid, doc.data), hasProfile: true, polls }, revalidate: 60 };
    }
    // Posted before profiles existed: build a simple profile from their newest poll.
    if (polls.length) {
      const p = polls[0];
      const profile = normalizeProfile(uid, { name: p.creatorName, photo: p.creatorPhoto });
      return { props: { profile, hasProfile: false, polls }, revalidate: 60 };
    }
    return { notFound: true, revalidate: 60 };
  } catch (e) {
    console.error('profile page', e);
    return { notFound: true, revalidate: 10 };
  }
};

export default ProfilePage;
