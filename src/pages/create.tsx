import React, { useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import {
  Alert,
  FormControlLabel,
  Switch,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  TextField,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import ChecklistIcon from '@mui/icons-material/Checklist';
import CollectionsIcon from '@mui/icons-material/CollectionsOutlined';
import CompareIcon from '@mui/icons-material/CompareArrows';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import ArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import ArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import RocketIcon from '@mui/icons-material/RocketLaunchOutlined';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { useAuth } from '../services/authService';
import { useMe, useProfile } from '../context/ProfileContext';
import { createPoll, isPollUrlUnique } from '../services/pollService';
import { requestAssist, type AssistResponse } from '../services/assistService';
import { useSnackbar } from '../context/SnackbarContext';
import ImageDropzone from '../components/ImageDropzone';
import PollVoting from '../components/PollVoting';
import { ACCENTS, CATEGORIES, POLL_TYPE_LABELS, type NewPoll, type Poll, type PollOption, type PollType, type ResultsVisibility } from '../types/poll';
import { previewImageUrl, randomId, slugify, SITE_URL } from '../lib/pollUtils';

const TYPE_CARDS: { type: PollType; icon: React.ReactNode; desc: string }[] = [
  { type: 'single', icon: <RadioButtonCheckedIcon />, desc: 'Pick one answer' },
  { type: 'multiple', icon: <ChecklistIcon />, desc: 'Pick several answers' },
  { type: 'image', icon: <CollectionsIcon />, desc: 'Vote on pictures' },
  { type: 'versus', icon: <CompareIcon />, desc: 'Two pictures, head-to-head' },
];

const DURATIONS = [
  { label: 'No end date', ms: 0 },
  { label: '1 hour', ms: 3600e3 },
  { label: '24 hours', ms: 86400e3 },
  { label: '3 days', ms: 3 * 86400e3 },
  { label: '1 week', ms: 7 * 86400e3 },
  { label: '30 days', ms: 30 * 86400e3 },
  { label: 'Custom date…', ms: -1 },
];

/** New polls close after 30 days unless the creator picks otherwise. */
const DEFAULT_DURATION = 30 * 86400e3;

/** Firestore rules validate at most 12 options per vote. */
const MAX_OPTIONS = 12;

const RESERVED = ['create', 'mypolls', 'api', 'embed', 'explore', 'login', 'admin', '404', '500', 'u', 'settings', 'privacy', 'terms', 'guidelines', 'cookies', 'contact', 'about', 'help', 'legal'];

const newOption = (): PollOption => ({ id: randomId(), text: '', votes: 0 });

const Section: React.FC<{ title: string; step: number; children: React.ReactNode; hint?: string }> = ({ title, step, children, hint }) => (
  <Paper sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: 4 }}>
    <Box display="flex" alignItems="center" gap={1.5} mb={hint ? 0.5 : 2.5}>
      <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: 'primary.main', color: '#1a0f00', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 14 }}>
        {step}
      </Box>
      <Typography variant="h6">{title}</Typography>
    </Box>
    {hint && (
      <Typography variant="body2" color="text.secondary" mb={2.5} ml={5.5}>
        {hint}
      </Typography>
    )}
    {children}
  </Paper>
);

const CreatePoll: React.FC = () => {
  const { user, loading, googleSignIn } = useAuth();
  const { profile } = useProfile();
  const me = useMe();
  const router = useRouter();
  const { showMessage } = useSnackbar();
  const [commentsOff, setCommentsOff] = useState(false);
  // Start from the user's default (Settings → Privacy), until they flip the switch themselves.
  const commentsTouched = useRef(false);
  useEffect(() => {
    if (profile && !commentsTouched.current) setCommentsOff(profile.privacy.commentsOffByDefault);
  }, [profile]);

  const [type, setType] = useState<PollType>('single');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [options, setOptions] = useState<PollOption[]>([newOption(), newOption()]);
  const [category, setCategory] = useState<string>('Other');
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  // AI assistant: similar existing polls + suggested category/tags, for the inputs in `assistFor`.
  const [assist, setAssist] = useState<AssistResponse | null>(null);
  const [assistFor, setAssistFor] = useState('');
  const [assistLoading, setAssistLoading] = useState(false);
  const [duration, setDuration] = useState(DEFAULT_DURATION);
  const [customEnd, setCustomEnd] = useState('');
  const [resultsVisibility, setResultsVisibility] = useState<ResultsVisibility>('always');
  const [maxChoices, setMaxChoices] = useState(2);
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [sharingMessage, setSharingMessage] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<'idle' | 'checking' | 'ok' | 'taken'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);

  const needsImages = type === 'image' || type === 'versus';
  const allPictures = options.length >= 2 && options.every((o) => o.imageUrl && !o.text.trim());
  const err = (m: string) => showMessage(m, 'error');

  // Pre-fill from the home-page composer: /create?type=versus&title=...
  useEffect(() => {
    if (!router.isReady) return;
    const { type: qType, title: qTitle, tag: qTag } = router.query;
    if (typeof qTag === 'string' && /^[a-z0-9-]{1,50}$/.test(qTag)) setTags((cur) => (cur.length ? cur : [qTag]));
    if (typeof qType === 'string' && ['single', 'multiple', 'image', 'versus'].includes(qType)) setType(qType as PollType);
    if (typeof qTitle === 'string' && qTitle.trim()) setTitle((t) => t || qTitle.trim().slice(0, 140));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady]);

  // Versus polls are always exactly two options.
  useEffect(() => {
    if (type === 'versus') setOptions((o) => (o.length >= 2 ? o.slice(0, 2) : [...o, newOption()]));
    if (type === 'multiple') setMaxChoices((m) => Math.min(Math.max(2, m), Math.max(2, options.length)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  // Auto-generate the URL from the title until the user edits it.
  useEffect(() => {
    if (!slugTouched) setSlug(slugify(title));
  }, [title, slugTouched]);

  // Debounced availability check.
  useEffect(() => {
    if (!slug) {
      setSlugState('idle');
      return;
    }
    setSlugState('checking');
    const t = setTimeout(() => {
      isPollUrlUnique(slug)
        .then((ok) => setSlugState(ok && !RESERVED.includes(slug) ? 'ok' : 'taken'))
        .catch(() => setSlugState('idle'));
    }, 450);
    return () => clearTimeout(t);
  }, [slug]);

  const endsAt = useMemo(() => {
    if (duration === -1) return customEnd ? new Date(customEnd).getTime() : null;
    return duration > 0 ? Date.now() + duration : null;
  }, [duration, customEnd]);

  const filledOptions = options.filter((o) => o.text.trim() || o.imageUrl);
  const problems = useMemo(() => {
    const p: string[] = [];
    if (!title.trim()) p.push('Add a question.');
    // Quick sense check (the moderation service does the real one): "hi", "test", "asdf"…
    else if (title.trim().length < 10 || !/[\p{L}\p{M}\p{N}]{3,}/u.test(title) || /^(hi+|hello+|hey+|hii+|ok+|test(ing)?( \d+)?|asdf\w*|how (are|r) (you|u)( all| guys)?|good (morning|night|evening|afternoon)( all| guys)?|what'?s up|wassup)\b[\s!.?]*$/i.test(title.trim()))
      p.push('Write a full question, so people know what they are voting on.');
    const texts = options.map((o) => o.text.trim().toLowerCase()).filter(Boolean);
    if (new Set(texts).size < texts.length) p.push('Every option needs to be different.');
    if (filledOptions.length < 2) p.push('Add at least two options.');
    if (needsImages && options.some((o) => !o.imageUrl)) p.push('Every option needs an image for this poll type.');
    if (options.some((o) => !o.text.trim() && !o.imageUrl)) p.push('Give every option some text, a picture, or both.');
    if (!slug) p.push('Choose a URL for your poll.');
    if (slugState === 'taken' || RESERVED.includes(slug)) p.push('That URL is taken.');
    if (duration === -1 && (!endsAt || endsAt < Date.now() + 60e3)) p.push('Pick an end date in the future.');
    return p;
  }, [title, filledOptions.length, needsImages, options, slug, slugState, duration, endsAt]);

  // What the assistant looks at; a change re-runs it (debounced).
  const assistInput = useMemo(
    () => ({ title: title.trim(), description: description.trim().slice(0, 300), options: options.map((o) => o.text.trim()).filter(Boolean) }),
    [title, description, options],
  );
  const assistKey = JSON.stringify(assistInput);
  useEffect(() => {
    if (!user || assistInput.title.length < 12 || assistKey === assistFor) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setAssistLoading(true);
      try {
        const r = await requestAssist(user, assistInput, ctrl.signal);
        if (r) {
          setAssist(r);
          setAssistFor(assistKey);
        }
      } catch {
        /* the assistant is optional */
      } finally {
        if (!ctrl.signal.aborted) setAssistLoading(false);
      }
    }, 1100);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, assistKey]);

  // Apply the suggested category unless the creator picked one themselves.
  useEffect(() => {
    if (assist?.category && !categoryTouched) setCategory(assist.category);
  }, [assist?.category, categoryTouched]);
  const suggestedTags = (assist?.tags || []).filter((t) => !tags.includes(t));

  const updateOption = (id: string, patch: Partial<PollOption>) => setOptions((os) => os.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const move = (i: number, d: -1 | 1) =>
    setOptions((os) => {
      const n = [...os];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  const previewPoll: Poll = {
    id: 'preview',
    title: title || 'Your question will appear here',
    description,
    url: slug,
    sharingMessage,
    creatorUid: user?.uid || '',
    commentsOff,
    type,
    options: options.map((o, i) => ({ ...o, text: o.text || (o.imageUrl ? '' : `Option ${i + 1}`) })),
    imageUrl,
    requireSignIn: true,
    maxChoices,
    resultsVisibility,
    endsAt,
    closed: false,
    category,
    tags,
    accent,
    totalVoters: 0,
    voters: [],
    createdAt: Date.now(),
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTriedSubmit(true);
    if (!user) {
      googleSignIn();
      return;
    }
    if (problems.length) {
      err(problems[0]);
      return;
    }
    setSubmitting(true);
    try {
      const data: NewPoll = {
        title: title.trim(),
        description: description.trim(),
        url: slug,
        sharingMessage: sharingMessage.trim() || `🗳️ ${title.trim()} — vote now on Indian Votes!`,
        creatorUid: user.uid,
        creatorName: me.name,
        creatorPhoto: me.photo,
        commentsOff,
        type,
        options: options.map((o) => ({ id: o.id, text: o.text.trim(), votes: 0, ...(o.imageUrl ? { imageUrl: o.imageUrl } : {}) })),
        imageUrl,
        // Everyone signs in to vote (one person, one vote); kept on the poll for older readers of the field.
        requireSignIn: true,
        maxChoices: type === 'multiple' ? Math.min(maxChoices, options.length) : 1,
        resultsVisibility,
        endsAt: duration > 0 ? Date.now() + duration : endsAt,
        category,
        tags,
        accent,
      };
      // Make sure the stored meaning vector matches what is being published.
      let embedding = assistFor === assistKey ? assist?.embedding ?? null : null;
      if (!embedding && assistInput.title.length >= 8) {
        embedding = await requestAssist(user, assistInput, AbortSignal.timeout(6000))
          .then((r) => r?.embedding ?? null)
          .catch(() => null);
      }
      await createPoll(data, embedding);
      // Render the link-preview image now, so the first share already finds it cached.
      fetch(previewImageUrl(slug)).catch(() => undefined);
      showMessage('Poll published! Now share it 🚀', 'success');
      router.push(`/${slug}`);
    } catch (e: any) {
      err(e?.message || 'Could not create the poll.');
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Head>
        <title>Create a Free Online Poll – Image & Text Polls | Indian Votes</title>
        <meta name="description" content="Make a free online poll in seconds. Add images, set a deadline, hide results until voting ends and share on WhatsApp, Instagram and X with auto-generated cards." />
        <link rel="canonical" href={`${SITE_URL}/create`} />
      </Head>
      <Typography variant="h3" component="h1" mb={1}>
        Create a poll
      </Typography>
      <Typography color="text.secondary" mb={3}>
        Text, multiple-choice, image and head-to-head polls — with live results and beautiful share cards.
      </Typography>

      {!loading && !user && (
        <Alert severity="info" sx={{ mb: 3 }} action={<Button color="inherit" onClick={googleSignIn} sx={{ whiteSpace: 'nowrap' }}>Sign in</Button>}>
          Sign in with Google to upload images and publish your poll. You can start filling it in now.
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit} display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.25fr) minmax(0, 1fr)' }} gap={3} alignItems="start">
        <Box display="flex" flexDirection="column" gap={3}>
          <Section step={1} title="Poll type">
            <Box display="grid" gridTemplateColumns={{ xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }} gap={1.5}>
              {TYPE_CARDS.map((c) => {
                const active = c.type === type;
                return (
                  <Box
                    key={c.type}
                    component="button"
                    type="button"
                    onClick={() => setType(c.type)}
                    aria-pressed={active}
                    sx={{
                      font: 'inherit',
                      color: 'inherit',
                      cursor: 'pointer',
                      textAlign: 'left',
                      p: 1.75,
                      borderRadius: 3,
                      border: '1.5px solid',
                      borderColor: active ? 'primary.main' : 'rgba(255,255,255,.08)',
                      bgcolor: active ? alpha('#FF9933', 0.1) : 'rgba(255,255,255,.02)',
                      '&:hover': { borderColor: 'primary.main' },
                    }}
                  >
                    <Box color={active ? 'primary.main' : 'text.secondary'}>{c.icon}</Box>
                    <Typography fontWeight={700} mt={0.5}>
                      {POLL_TYPE_LABELS[c.type]}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {c.desc}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Section>

          <Section step={2} title="Your question">
            <TextField
              label="Question"
              placeholder="e.g. Who will win IPL 2027?"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 140))}
              fullWidth
              required
              error={triedSubmit && !title.trim()}
              helperText={`${title.length}/140`}
            />
            {assist && assistFor === assistKey && assist.similar.length > 0 && (
              <Alert severity="info" icon={<AutoAwesomeIcon />} sx={{ mt: 2 }}>
                <Typography fontWeight={700} mb={0.5}>
                  {assist.similar.length === 1 ? 'A similar poll already exists' : 'Similar polls already exist'}
                </Typography>
                <Typography variant="body2" mb={1}>
                  Votes count for more in one place. Join one of these, or carry on if yours asks something different.
                </Typography>
                {assist.similar.map((p) => (
                  <Box key={p.url} display="flex" alignItems="center" gap={1} py={0.5} flexWrap="wrap">
                    <Link href={`/${p.url}`} target="_blank" style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {p.title} <OpenInNewIcon sx={{ fontSize: 14 }} />
                    </Link>
                    <Typography variant="caption" color="text.secondary">
                      {p.totalVoters.toLocaleString('en-IN')} {p.totalVoters === 1 ? 'vote' : 'votes'}
                      {p.closed ? ' · closed' : ''}
                    </Typography>
                  </Box>
                ))}
              </Alert>
            )}
            <TextField
              select
              label="Category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setCategoryTouched(true);
              }}
              fullWidth
              sx={{ mt: 2 }}
              helperText={
                assistLoading
                  ? 'Finding the best category…'
                  : assist?.category && !categoryTouched && category === assist.category
                    ? '✨ Suggested from your question; change it if it’s wrong'
                    : 'Helps people find your poll'
              }
            >
              {CATEGORIES.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 1000))}
              multiline
              minRows={3}
              fullWidth
              sx={{ mt: 2 }}
            />
            <Typography fontWeight={600} mt={2.5} mb={1}>
              Cover image <Typography component="span" color="text.secondary">(optional — also shown on share cards)</Typography>
            </Typography>
            <ImageDropzone value={imageUrl} onChange={setImageUrl} uid={user?.uid ?? null} onNeedSignIn={googleSignIn} onError={err} label="Add a cover image" aspect="21 / 9" />
          </Section>

          <Section
            step={3}
            title="Options"
            hint={
              needsImages
                ? 'Upload a picture for every option. Labels are optional.'
                : 'Each option can be text, a picture with text (shown as an icon), or just a picture (shown large).'
            }
          >
            {!needsImages && allPictures && (
              <Alert
                severity="info"
                sx={{ mb: 2 }}
                action={
                  <Button color="inherit" size="small" onClick={() => setType('image')}>
                    Switch
                  </Button>
                }
              >
                All your options are pictures — switch to an Image poll for a big picture grid?
              </Alert>
            )}
            <Box display={needsImages ? 'grid' : 'flex'} flexDirection="column" gridTemplateColumns={{ xs: '1fr 1fr', sm: type === 'versus' ? '1fr 1fr' : '1fr 1fr 1fr' }} gap={needsImages ? 2 : 1.5}>
              {options.map((o, i) =>
                needsImages ? (
                  <Box key={o.id}>
                    <ImageDropzone
                      value={o.imageUrl}
                      onChange={(url) => updateOption(o.id, { imageUrl: url })}
                      uid={user?.uid ?? null}
                      onNeedSignIn={googleSignIn}
                      onError={err}
                      label={type === 'versus' ? (i === 0 ? 'Left picture' : 'Right picture') : `Picture ${i + 1}`}
                      aspect={type === 'versus' ? '3 / 4' : '1 / 1'}
                      maxSide={1200}
                    />
                    <Box display="flex" gap={0.5} mt={1}>
                      <TextField size="small" placeholder={`Label ${i + 1} (optional)`} value={o.text} onChange={(e) => updateOption(o.id, { text: e.target.value.slice(0, 60) })} fullWidth />
                      {type !== 'versus' && (
                        <IconButton size="small" onClick={() => setOptions((os) => os.filter((x) => x.id !== o.id))} disabled={options.length <= 2} aria-label="Remove option">
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      )}
                    </Box>
                  </Box>
                ) : (
                  <Box key={o.id} display="flex" alignItems="center" gap={1}>
                    <Tooltip title={o.imageUrl ? 'Change or remove picture' : 'Add a picture to this option'}>
                      <Box width={o.imageUrl && !o.text.trim() ? 96 : 48} flexShrink={0} sx={{ transition: 'width .2s' }}>
                        <ImageDropzone compact value={o.imageUrl} onChange={(url) => updateOption(o.id, { imageUrl: url })} uid={user?.uid ?? null} onNeedSignIn={googleSignIn} onError={err} aspect={o.imageUrl && !o.text.trim() ? '4 / 3' : '1 / 1'} maxSide={1200} />
                      </Box>
                    </Tooltip>
                    <TextField
                      size="small"
                      label={`Option ${i + 1}`}
                      placeholder={o.imageUrl ? 'Optional — leave empty for a picture-only option' : ''}
                      helperText={o.imageUrl ? (o.text.trim() ? 'Picture shown as an icon' : 'Picture-only — shown large') : undefined}
                      value={o.text}
                      onChange={(e) => updateOption(o.id, { text: e.target.value.slice(0, 100) })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (i === options.length - 1 && options.length < MAX_OPTIONS) setOptions((os) => [...os, newOption()]);
                        }
                      }}
                      fullWidth
                      error={triedSubmit && !o.text.trim() && !o.imageUrl}
                    />
                    <Box display="flex" flexDirection="column">
                      <IconButton size="small" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" sx={{ p: 0.25 }}>
                        <ArrowUpIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => move(i, 1)} disabled={i === options.length - 1} aria-label="Move down" sx={{ p: 0.25 }}>
                        <ArrowDownIcon fontSize="small" />
                      </IconButton>
                    </Box>
                    <IconButton onClick={() => setOptions((os) => os.filter((x) => x.id !== o.id))} disabled={options.length <= 2} aria-label="Remove option">
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                ),
              )}
            </Box>
            {type !== 'versus' && (
              <Button startIcon={<AddIcon />} onClick={() => setOptions((os) => [...os, newOption()])} disabled={options.length >= MAX_OPTIONS} sx={{ mt: 2 }} color="inherit">
                Add option
              </Button>
            )}
          </Section>

          <Section step={4} title="Settings">
            <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }} gap={2}>
              <TextField select label="Poll closes" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {DURATIONS.map((d) => (
                  <MenuItem key={d.label} value={d.ms}>
                    {d.label}
                  </MenuItem>
                ))}
              </TextField>
              {duration === -1 && (
                <TextField type="datetime-local" label="Closes at" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ gridColumn: { sm: '2' } }} />
              )}
              <TextField select label="Who sees results" value={resultsVisibility} onChange={(e) => setResultsVisibility(e.target.value as ResultsVisibility)}>
                <MenuItem value="always">Everyone, anytime</MenuItem>
                <MenuItem value="after-vote">Only after voting</MenuItem>
                <MenuItem value="after-close">Only when the poll closes</MenuItem>
              </TextField>
              {type === 'multiple' && (
                <TextField select label="Max choices per voter" value={Math.min(maxChoices, options.length)} onChange={(e) => setMaxChoices(Number(e.target.value))}>
                  {Array.from({ length: Math.max(1, options.length - 1) }, (_, i) => i + 2).map((n) => (
                    <MenuItem key={n} value={n}>
                      {n === options.length ? `Any (${n})` : n}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              <Autocomplete
                multiple
                freeSolo
                options={[] as string[]}
                value={tags}
                onChange={(_, v) => setTags(v.map((t) => slugify(String(t))).filter(Boolean).slice(0, 8))}
                renderTags={(v, getTagProps) => v.map((t, i) => <Chip size="small" label={`#${t}`} {...getTagProps({ index: i })} key={t} />)}
                renderInput={(p) => <TextField {...p} label="Tags" placeholder="Type and press Enter" />}
                sx={{ gridColumn: { sm: '1 / -1' } }}
              />
              {suggestedTags.length > 0 && (
                <Box display="flex" alignItems="center" gap={0.75} flexWrap="wrap" sx={{ gridColumn: { sm: '1 / -1' }, mt: -1 }}>
                  <Typography variant="caption" color="text.secondary" display="flex" alignItems="center" gap={0.5}>
                    <AutoAwesomeIcon sx={{ fontSize: 14 }} /> Suggested:
                  </Typography>
                  {suggestedTags.map((t) => (
                    <Chip key={t} size="small" variant="outlined" label={`+ #${t}`} onClick={() => setTags((cur) => [...cur, t].slice(0, 8))} />
                  ))}
                  {suggestedTags.length > 1 && (
                    <Button size="small" onClick={() => setTags((cur) => Array.from(new Set([...cur, ...suggestedTags])).slice(0, 8))}>
                      Add all
                    </Button>
                  )}
                </Box>
              )}
            </Box>
            <FormControlLabel
              sx={{ mt: 1.5, alignItems: 'flex-start' }}
              control={
                <Switch
                  checked={!commentsOff}
                  onChange={(e) => {
                    commentsTouched.current = true;
                    setCommentsOff(!e.target.checked);
                  }}
                />
              }
              label={
                <Box pt={0.75}>
                  <Typography>Allow comments</Typography>
                  <Typography variant="caption" color="text.secondary">
                    People can discuss your poll. You can turn this off anytime from the poll page or My polls.
                  </Typography>
                </Box>
              }
            />
            <Typography fontWeight={600} mt={2} mb={1}>
              Accent colour
            </Typography>
            <Box display="flex" gap={1}>
              {ACCENTS.map((c) => (
                <Box
                  key={c}
                  component="button"
                  type="button"
                  aria-label={`Accent ${c}`}
                  onClick={() => setAccent(c)}
                  sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: c, border: accent === c ? '3px solid #fff' : '3px solid transparent', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                >
                  {accent === c && <CheckIcon sx={{ fontSize: 16, color: '#111' }} />}
                </Box>
              ))}
            </Box>
          </Section>

          <Section step={5} title="Sharing">
            <TextField
              label="Share message"
              placeholder={title ? `🗳️ ${title} — vote now!` : '🗳️ Vote now on Indian Votes!'}
              value={sharingMessage}
              onChange={(e) => setSharingMessage(e.target.value.slice(0, 280))}
              multiline
              minRows={2}
              fullWidth
              helperText="Pre-filled when people share on WhatsApp, X, Telegram…"
            />
            <TextField
              label="Poll link"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              fullWidth
              sx={{ mt: 2 }}
              error={slugState === 'taken'}
              helperText={slugState === 'taken' ? 'This link is already taken — try another.' : slugState === 'ok' ? 'Available ✓' : ' '}
              InputProps={{
                startAdornment: <InputAdornment position="start">{SITE_URL.replace(/^https?:\/\//, '')}/</InputAdornment>,
                endAdornment: slugState === 'checking' ? <CircularProgress size={18} /> : slugState === 'ok' ? <CheckIcon color="success" /> : null,
              }}
            />
          </Section>

          <Box display="flex" justifyContent="flex-end" gap={2} alignItems="center" flexWrap="wrap" sx={{ '& > button': { width: { xs: '100%', sm: 'auto' } } }}>
            {triedSubmit && problems.length > 0 && (
              <Typography color="error" variant="body2">
                {problems[0]}
              </Typography>
            )}
            <Button type="submit" variant="contained" size="large" startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : <RocketIcon />} disabled={submitting} sx={{ px: 4, py: 1.5 }}>
              {user ? 'Publish poll' : 'Sign in & publish'}
            </Button>
          </Box>
        </Box>

        <Box sx={{ position: { md: 'sticky' }, top: { md: 88 } }}>
          <Typography variant="overline" color="text.secondary">
            Live preview
          </Typography>
          <Paper sx={{ borderRadius: 4, overflow: 'hidden', borderTop: `4px solid ${accent}` }}>
            {imageUrl && <Box component="img" src={imageUrl} alt="" sx={{ width: '100%', aspectRatio: '21 / 9', objectFit: 'cover', display: 'block' }} />}
            <Box p={2.5}>
              <Typography variant="h5" component="p" mb={description ? 1 : 2}>
                {previewPoll.title}
              </Typography>
              {description && (
                <Typography color="text.secondary" variant="body2" mb={2} sx={{ whiteSpace: 'pre-line' }}>
                  {description}
                </Typography>
              )}
              <PollVoting preview dense poll={previewPoll} uid={user?.uid ?? null} onRequireSignIn={() => undefined} onError={(m) => showMessage(m, 'info')} />
            </Box>
          </Paper>
          <Tooltip title="Every poll gets auto-generated share images with live results">
            <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>
              ✨ Share cards for WhatsApp, Instagram stories, X and more are generated automatically.
            </Typography>
          </Tooltip>
        </Box>
      </Box>
    </Container>
  );
};

export default CreatePoll;
