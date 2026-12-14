// Settings: edit profile (with picture), account details, privacy and safety, and your data.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Avatar,
  Badge,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  Menu,
  MenuItem,
  Paper,
  Skeleton,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import PersonIcon from '@mui/icons-material/PersonOutlineRounded';
import AccountIcon from '@mui/icons-material/ManageAccountsOutlined';
import ShieldIcon from '@mui/icons-material/ShieldOutlined';
import DataIcon from '@mui/icons-material/Inventory2Outlined';
import ChevronIcon from '@mui/icons-material/ChevronRightRounded';
import BackIcon from '@mui/icons-material/ArrowBackRounded';
import CameraIcon from '@mui/icons-material/PhotoCameraOutlined';
import UploadIcon from '@mui/icons-material/FileUploadOutlined';
import GoogleIcon from '@mui/icons-material/Google';
import DeleteIcon from '@mui/icons-material/DeleteOutlineRounded';
import DownloadIcon from '@mui/icons-material/FileDownloadOutlined';
import CheckIcon from '@mui/icons-material/CheckCircleRounded';
import LockIcon from '@mui/icons-material/LockOutlined';
import { useProfile } from '../context/ProfileContext';
import { useSnackbar } from '../context/SnackbarContext';
import { googleSignIn, logout } from '../services/authService';
import {
  deleteAccount,
  downloadMyData,
  getPrivateAccount,
  isUsernameAvailable,
  removeOldAvatar,
  updatePrivateAccount,
  updateProfile,
  uploadAvatar,
  type ProfileChanges,
} from '../services/profileService';
import { cleanHandle, cleanWebsite, profilePath, usernameProblem } from '../lib/profileUtils';
import SocialIcon from '../components/SocialIcon';
import { GENDERS, LIMITS, LINK_SITES, type PrivateAccount, type Profile, type ProfileLinks } from '../types/profile';

type Tab = 'profile' | 'account' | 'privacy' | 'data';

const TABS: { id: Tab; label: string; hint: string; Icon: typeof PersonIcon }[] = [
  { id: 'profile', label: 'Edit profile', hint: 'Picture, name, username, bio and links', Icon: PersonIcon },
  { id: 'account', label: 'Account', hint: 'Email, birth date and gender', Icon: AccountIcon },
  { id: 'privacy', label: 'Privacy and safety', hint: 'Who sees your votes, search engines, comments', Icon: ShieldIcon },
  { id: 'data', label: 'Your data', hint: 'Download your data or delete your account', Icon: DataIcon },
];

const Section: React.FC<{ title: string; hint?: string; children: React.ReactNode }> = ({ title, hint, children }) => (
  <Box mb={3.5}>
    <Typography fontWeight={800} fontSize={17}>
      {title}
    </Typography>
    {hint && (
      <Typography variant="body2" color="text.secondary" mt={0.25}>
        {hint}
      </Typography>
    )}
    <Box mt={1.75}>{children}</Box>
  </Box>
);

const counter = (v: string, max: number) => `${v.length}/${max}`;

// ---------------------------------------------------------------------------
// Edit profile
// ---------------------------------------------------------------------------
const EditProfile: React.FC<{ profile: Profile }> = ({ profile }) => {
  const { user } = useProfile();
  const { showMessage } = useSnackbar();
  const [photo, setPhoto] = useState(profile.photo);
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [pronouns, setPronouns] = useState(profile.pronouns);
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location);
  const [website, setWebsite] = useState(profile.website);
  const [links, setLinks] = useState<Record<string, string>>({ ...profile.links });
  const [check, setCheck] = useState<'idle' | 'checking' | 'ok' | 'taken'>('idle');
  const [uploading, setUploading] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoMenu, setPhotoMenu] = useState<HTMLElement | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const usernameErr = usernameProblem(username);
  useEffect(() => {
    if (username === profile.username || usernameErr) return setCheck('idle');
    setCheck('checking');
    const t = setTimeout(() => {
      isUsernameAvailable(username, profile.uid)
        .then((ok) => setCheck(ok ? 'ok' : 'taken'))
        .catch(() => setCheck('idle'));
    }, 350);
    return () => clearTimeout(t);
  }, [username, usernameErr, profile.username, profile.uid]);

  const websiteClean = cleanWebsite(website);
  const websiteErr = website.trim() && !websiteClean ? 'Enter a valid web address, like example.com' : '';
  const cleanLinks = useMemo(() => {
    const out: ProfileLinks = {};
    for (const s of LINK_SITES) {
      const h = cleanHandle(links[s.key] || '');
      if (h) out[s.key] = h;
    }
    return out;
  }, [links]);
  const linkErr = (k: string) => (links[k]?.trim() && !cleanHandle(links[k]) ? 'Enter just the username' : '');

  const changes: ProfileChanges = {};
  if (photo !== profile.photo) changes.photo = photo;
  if (name.trim() !== profile.name) changes.name = name.trim();
  if (username !== profile.username) changes.username = username;
  if (pronouns.trim() !== profile.pronouns) changes.pronouns = pronouns.trim();
  if (bio.trim() !== profile.bio) changes.bio = bio.trim();
  if (location.trim() !== profile.location) changes.location = location.trim();
  if (websiteClean !== profile.website) changes.website = websiteClean;
  if (JSON.stringify(cleanLinks) !== JSON.stringify(profile.links)) changes.links = cleanLinks;
  const dirty = Object.keys(changes).length > 0;
  const valid =
    name.trim().length > 0 && !usernameErr && (username === profile.username || check === 'ok') && !websiteErr && LINK_SITES.every((s) => !linkErr(s.key));

  const pick = async (f: File | undefined) => {
    if (!f || !user) return;
    setUploading(0);
    try {
      const url = await uploadAvatar(f, user.uid, setUploading);
      if (photo !== profile.photo) removeOldAvatar(photo); // an unsaved upload we no longer need
      setPhoto(url);
    } catch (e: any) {
      showMessage(e.message || 'Could not upload that picture.', 'error');
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    if (!dirty || !valid) return;
    setSaving(true);
    try {
      await updateProfile(profile, changes);
      if (changes.photo !== undefined) removeOldAvatar(profile.photo);
      showMessage('Profile saved', 'success');
    } catch (e: any) {
      showMessage(e.message || 'Could not save. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={2.5} mb={3.5}>
        <Badge
          overlap="circular"
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          badgeContent={
            <IconButton
              size="small"
              onClick={(e) => setPhotoMenu(e.currentTarget)}
              aria-label="Change profile picture"
              sx={{ bgcolor: 'primary.main', color: '#1a0f00', border: '3px solid #131A2A', '&:hover': { bgcolor: '#FFB566' } }}
            >
              <CameraIcon sx={{ fontSize: 18 }} />
            </IconButton>
          }
        >
          <ButtonBase onClick={(e) => setPhotoMenu(e.currentTarget)} sx={{ borderRadius: '50%' }} aria-label="Change profile picture">
            <Avatar src={photo || undefined} alt="" sx={{ width: 96, height: 96, fontSize: 38, fontWeight: 800, bgcolor: '#2A3550' }}>
              {name[0]?.toUpperCase()}
            </Avatar>
            {uploading !== null && (
              <Box position="absolute" sx={{ inset: 0, borderRadius: '50%', bgcolor: 'rgba(0,0,0,.55)', display: 'grid', placeItems: 'center' }}>
                <CircularProgress variant={uploading > 0 ? 'determinate' : 'indeterminate'} value={uploading} size={36} />
              </Box>
            )}
          </ButtonBase>
        </Badge>
        <Box minWidth={0}>
          <Typography fontWeight={800} noWrap>
            Profile picture
          </Typography>
          <Typography variant="body2" color="text.secondary">
            A square photo works best. JPG, PNG or WebP.
          </Typography>
          <Button size="small" sx={{ mt: 0.5, ml: -1 }} onClick={(e) => setPhotoMenu(e.currentTarget)}>
            Change picture
          </Button>
        </Box>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files?.[0]).then(() => (e.target.value = ''))} />
        <Menu anchorEl={photoMenu} open={!!photoMenu} onClose={() => setPhotoMenu(null)} PaperProps={{ sx: { borderRadius: 3, minWidth: 220 } }}>
          <MenuItem
            onClick={() => {
              setPhotoMenu(null);
              file.current?.click();
            }}
          >
            <ListItemIcon>
              <UploadIcon fontSize="small" />
            </ListItemIcon>
            Upload a new picture
          </MenuItem>
          {user?.photoURL && photo !== user.photoURL && (
            <MenuItem
              onClick={() => {
                setPhotoMenu(null);
                setPhoto(user.photoURL || '');
              }}
            >
              <ListItemIcon>
                <GoogleIcon fontSize="small" />
              </ListItemIcon>
              Use my Google picture
            </MenuItem>
          )}
          {photo && (
            <MenuItem
              onClick={() => {
                setPhotoMenu(null);
                setPhoto('');
              }}
              sx={{ color: 'error.main' }}
            >
              <ListItemIcon>
                <DeleteIcon fontSize="small" color="error" />
              </ListItemIcon>
              Remove picture
            </MenuItem>
          )}
        </Menu>
      </Box>

      <Section title="About you">
        <Box display="grid" gap={2.25}>
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value.slice(0, LIMITS.name))} required helperText={counter(name, LIMITS.name)} FormHelperTextProps={{ sx: { textAlign: 'right' } }} />
          <TextField
            label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, '').slice(0, 15))}
            error={!!usernameErr || check === 'taken'}
            helperText={
              usernameErr ||
              (check === 'taken' ? 'That username is taken.' : `indianvotes.com/u/${username || 'username'}${username !== profile.username ? ' · your old username becomes free for others' : ''}`)
            }
            autoCapitalize="none"
            spellCheck={false}
            InputProps={{
              startAdornment: <InputAdornment position="start">@</InputAdornment>,
              endAdornment: check === 'checking' ? <CircularProgress size={18} /> : check === 'ok' ? <CheckIcon color="success" fontSize="small" /> : null,
            }}
          />
          <TextField label="Pronouns" placeholder="e.g. she/her" value={pronouns} onChange={(e) => setPronouns(e.target.value.slice(0, LIMITS.pronouns))} />
          <TextField
            label="Bio"
            placeholder="Tell India a little about yourself"
            value={bio}
            onChange={(e) => setBio(e.target.value.replace(/\n{3,}/g, '\n\n').slice(0, LIMITS.bio))}
            multiline
            minRows={3}
            helperText={counter(bio, LIMITS.bio)}
            FormHelperTextProps={{ sx: { textAlign: 'right' } }}
          />
          <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }} gap={2.25}>
            <TextField label="Location" placeholder="e.g. Pune, Maharashtra" value={location} onChange={(e) => setLocation(e.target.value.slice(0, LIMITS.location))} />
            <TextField
              label="Website"
              placeholder="example.com"
              value={website}
              onChange={(e) => setWebsite(e.target.value.slice(0, LIMITS.website))}
              error={!!websiteErr}
              helperText={websiteErr || ' '}
              inputProps={{ inputMode: 'url', autoCapitalize: 'none' }}
            />
          </Box>
        </Box>
      </Section>

      <Section title="Social links" hint="Add your other profiles. Paste a username or a profile link.">
        <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }} gap={2}>
          {LINK_SITES.map((s) => (
            <TextField
              key={s.key}
              size="small"
              label={s.label}
              value={links[s.key] || ''}
              onChange={(e) => setLinks((l) => ({ ...l, [s.key]: e.target.value.slice(0, LIMITS.handle + 40) }))}
              onBlur={() => setLinks((l) => ({ ...l, [s.key]: cleanHandle(l[s.key] || '') || l[s.key] || '' }))}
              error={!!linkErr(s.key)}
              helperText={linkErr(s.key) || undefined}
              placeholder="username"
              inputProps={{ autoCapitalize: 'none', spellCheck: false }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SocialIcon site={s.key} sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
              }}
            />
          ))}
        </Box>
      </Section>

      <Box
        sx={{
          position: 'sticky',
          bottom: { xs: 'calc(64px + env(safe-area-inset-bottom))', md: 0 },
          mx: { xs: -2, sm: -3 },
          px: { xs: 2, sm: 3 },
          py: 1.5,
          bgcolor: 'rgba(19,26,42,.92)',
          backdropFilter: 'blur(12px)',
          borderTop: '1px solid rgba(255,255,255,.06)',
          display: 'flex',
          gap: 1,
          justifyContent: 'flex-end',
          alignItems: 'center',
          zIndex: 2,
        }}
      >
        <Button component={Link} href={profilePath(profile.username)} color="inherit" sx={{ color: 'text.secondary', mr: 'auto' }}>
          View profile
        </Button>
        <Button variant="contained" onClick={save} disabled={!dirty || !valid || saving || uploading !== null} sx={{ minWidth: 120 }}>
          {saving ? <CircularProgress size={20} color="inherit" /> : 'Save'}
        </Button>
      </Box>
    </Box>
  );
};

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------
const AccountSettings: React.FC<{ uid: string }> = ({ uid }) => {
  const { showMessage } = useSnackbar();
  const [acct, setAcct] = useState<PrivateAccount | null>(null);
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPrivateAccount(uid).then((a) => {
      setAcct(a);
      setBirthDate(a?.birthDate || '');
      setGender(a?.gender || '');
    });
  }, [uid]);

  if (!acct) return <Skeleton variant="rounded" height={260} />;
  const today = new Date().toISOString().slice(0, 10);
  const dateErr = birthDate && (birthDate > today || birthDate < '1900-01-01') ? 'Enter a real birth date.' : '';
  const dirty = birthDate !== acct.birthDate || gender !== acct.gender;

  const save = async () => {
    setSaving(true);
    try {
      await updatePrivateAccount(uid, { birthDate, gender });
      setAcct({ ...acct, birthDate, gender });
      showMessage('Saved', 'success');
    } catch {
      showMessage('Could not save. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <Section title="Email" hint="From your Google account. Never shown on your profile.">
        <TextField value={acct.email} fullWidth disabled InputProps={{ endAdornment: <GoogleIcon fontSize="small" sx={{ color: 'text.secondary' }} /> }} />
      </Section>
      <Section title="Personal details" hint="Private: only you can see these. They help us keep Indian Votes safe and right for your age.">
        <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }} gap={2.25}>
          <TextField
            type="date"
            label="Birth date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: today, min: '1900-01-01' }}
            error={!!dateErr}
            helperText={dateErr || ' '}
          />
          <TextField select label="Gender" value={gender} onChange={(e) => setGender(e.target.value)} SelectProps={{ native: true }} InputLabelProps={{ shrink: true }} helperText=" ">
            {GENDERS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </TextField>
        </Box>
        <Box display="flex" justifyContent="flex-end">
          <Button variant="contained" onClick={save} disabled={!dirty || !!dateErr || saving}>
            {saving ? <CircularProgress size={20} color="inherit" /> : 'Save'}
          </Button>
        </Box>
      </Section>
      <Divider sx={{ mb: 3 }} />
      <Section title="Sign-in">
        <Typography variant="body2" color="text.secondary">
          You sign in with Google.
          {acct.acceptedTermsAt > 0 &&
            ` You accepted the Terms and Privacy Policy on ${new Date(acct.acceptedTermsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.`}
        </Typography>
        <Button variant="outlined" color="inherit" onClick={() => logout()} sx={{ mt: 1.5, borderColor: 'rgba(255,255,255,.24)' }}>
          Sign out
        </Button>
      </Section>
    </Box>
  );
};

// ---------------------------------------------------------------------------
// Privacy and safety
// ---------------------------------------------------------------------------
const Toggle: React.FC<{ title: string; hint: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }> = ({ title, hint, checked, onChange, disabled }) => (
  <Box display="flex" alignItems="flex-start" gap={2} py={1.75} sx={{ '& + &': { borderTop: '1px solid rgba(255,255,255,.06)' } }}>
    <Box flex={1} minWidth={0}>
      <Typography fontWeight={700}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" mt={0.25}>
        {hint}
      </Typography>
    </Box>
    <Switch checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} inputProps={{ 'aria-label': title }} />
  </Box>
);

const PrivacySettings: React.FC<{ profile: Profile }> = ({ profile }) => {
  const { showMessage } = useSnackbar();
  const [busy, setBusy] = useState(false);
  const set = async (key: keyof Profile['privacy'], value: boolean) => {
    setBusy(true);
    try {
      await updateProfile(profile, { privacy: { ...profile.privacy, [key]: value } });
      showMessage('Saved', 'success');
    } catch {
      showMessage('Could not save. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  };
  const p = profile.privacy;
  return (
    <Box>
      <Section title="Your activity">
        <Toggle
          title="Show my vote on my comments"
          hint="Your comments show which side you voted for, so discussions stay honest. Turn off to hide it on new comments."
          checked={!p.hideVotes}
          onChange={(v) => set('hideVotes', !v)}
          disabled={busy}
        />
        <Toggle
          title="Allow comments on my new polls"
          hint="The starting setting for new polls. You can still change it on each poll."
          checked={!p.commentsOffByDefault}
          onChange={(v) => set('commentsOffByDefault', !v)}
          disabled={busy}
        />
      </Section>
      <Section title="Discoverability">
        <Toggle
          title="Let search engines show my profile"
          hint="When off, we ask Google and other search engines not to list your profile page. Your polls stay public."
          checked={!p.noindex}
          onChange={(v) => set('noindex', !v)}
          disabled={busy}
        />
      </Section>
      <Paper sx={{ p: 2.5, borderRadius: 4, bgcolor: 'rgba(255,255,255,.02)' }}>
        <Box display="flex" gap={1.5}>
          <LockIcon sx={{ color: 'success.main', mt: 0.25 }} />
          <Box>
            <Typography fontWeight={800}>Always private</Typography>
            <Typography variant="body2" color="text.secondary" mt={0.5}>
              Your email, birth date and gender are never shown to anyone. Polls only ever show vote totals, never who voted for what. Your
              vote appears only on your own comments, and only if you allow it above.
            </Typography>
            <Box display="flex" gap={2} mt={1.25} flexWrap="wrap">
              <Typography component={Link} href="/privacy" variant="body2" color="primary.main" fontWeight={700}>
                Privacy Policy
              </Typography>
              <Typography component={Link} href="/guidelines" variant="body2" color="primary.main" fontWeight={700}>
                Community Guidelines
              </Typography>
            </Box>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
};

// ---------------------------------------------------------------------------
// Your data
// ---------------------------------------------------------------------------
const DataSettings: React.FC<{ profile: Profile }> = ({ profile }) => {
  const router = useRouter();
  const { showMessage } = useSnackbar();
  const [downloading, setDownloading] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadMyData();
    } catch {
      showMessage('Could not prepare your data. Please try again in a minute.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
      setConfirm(false);
      showMessage('Your account has been deleted. Sorry to see you go.', 'info');
      router.replace('/');
    } catch (e: any) {
      showMessage(e.message || 'Could not delete your account. Please try again.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box>
      <Section title="Download your data" hint="Get a copy of your profile, polls, comments, likes and votes as a file.">
        <Button variant="outlined" color="inherit" startIcon={downloading ? <CircularProgress size={16} color="inherit" /> : <DownloadIcon />} onClick={download} disabled={downloading} sx={{ borderColor: 'rgba(255,255,255,.24)' }}>
          {downloading ? 'Preparing…' : 'Download my data'}
        </Button>
      </Section>
      <Divider sx={{ mb: 3 }} />
      <Section title="Delete account" hint="Permanently deletes your profile, your polls (with their votes and discussions), your comments, likes and votes. This can't be undone.">
        <Button variant="outlined" color="error" startIcon={<DeleteIcon />} onClick={() => setConfirm(true)}>
          Delete my account
        </Button>
      </Section>

      <Dialog open={confirm} onClose={() => !deleting && setConfirm(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle fontWeight={800}>Delete your account?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Everything goes: your profile, {`@${profile.username}`}, your polls and their results, your comments and your votes. Google will ask you to confirm
            it&apos;s you.
          </Typography>
          <TextField
            fullWidth
            sx={{ mt: 2.5 }}
            label={`Type ${profile.username} to confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value.trim().replace(/^@/, '').toLowerCase())}
            autoCapitalize="none"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button color="inherit" onClick={() => setConfirm(false)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={remove} disabled={typed !== profile.username || deleting} sx={{ background: 'none', bgcolor: 'error.main' }}>
            {deleting ? <CircularProgress size={20} color="inherit" /> : 'Delete forever'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
const Settings: React.FC = () => {
  const router = useRouter();
  const { user, profile, loading } = useProfile();
  const q = router.query.tab;
  const tab: Tab | null = TABS.some((t) => t.id === q) ? (q as Tab) : null;
  const current = TABS.find((t) => t.id === (tab || 'profile'))!;
  const go = (t: Tab | null) => router.push(t ? `/settings?tab=${t}` : '/settings', undefined, { shallow: true, scroll: true });

  let body: React.ReactNode;
  if (loading || (user && !profile)) body = <Skeleton variant="rounded" height={420} sx={{ borderRadius: 4 }} />;
  else if (!user || !profile)
    body = (
      <Box textAlign="center" py={6}>
        <Typography variant="h6" fontWeight={800}>
          Sign in to see your settings
        </Typography>
        <Button variant="contained" startIcon={<GoogleIcon />} onClick={googleSignIn} sx={{ mt: 2 }}>
          Sign in with Google
        </Button>
      </Box>
    );
  else if (current.id === 'profile') body = <EditProfile key={profile.updatedAt} profile={profile} />;
  else if (current.id === 'account') body = <AccountSettings uid={profile.uid} />;
  else if (current.id === 'privacy') body = <PrivacySettings profile={profile} />;
  else body = <DataSettings profile={profile} />;

  const nav = (
    <Box component="nav" aria-label="Settings" display="flex" flexDirection="column" gap={0.5}>
      {TABS.map(({ id, label, hint, Icon }) => {
        const active = current.id === id && !!(tab || true);
        return (
          <ButtonBase
            key={id}
            onClick={() => go(id)}
            sx={{
              justifyContent: 'flex-start',
              textAlign: 'left',
              gap: 1.5,
              px: 1.5,
              py: 1.25,
              borderRadius: 3,
              bgcolor: { md: active ? 'rgba(255,153,51,.1)' : 'transparent' },
              color: { md: active ? 'primary.main' : 'text.primary' },
              '&:hover': { bgcolor: 'rgba(255,255,255,.05)' },
            }}
          >
            <Icon />
            <Box flex={1} minWidth={0}>
              <Typography fontWeight={700} color="inherit">
                {label}
              </Typography>
              <Typography variant="caption" color="text.secondary" display={{ xs: 'block', md: 'none' }}>
                {hint}
              </Typography>
            </Box>
            <ChevronIcon sx={{ color: 'text.secondary', display: { md: 'none' } }} />
          </ButtonBase>
        );
      })}
    </Box>
  );

  return (
    <>
      <Head>
        <title>{`${tab ? current.label : 'Settings'} | Indian Votes`}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 } }}>
        <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', md: '250px minmax(0, 1fr)' }} gap={3} alignItems="start">
          {/* Phones: a list of sections first (like X), then the section with a back arrow. */}
          <Box display={{ xs: tab ? 'none' : 'block', md: 'block' }} sx={{ position: { md: 'sticky' }, top: { md: 88 } }}>
            <Typography variant="h5" fontWeight={800} mb={2} px={{ md: 1.5 }}>
              Settings
            </Typography>
            {nav}
          </Box>
          <Paper
            sx={{
              display: { xs: tab ? 'block' : 'none', md: 'block' },
              p: { xs: 2, sm: 3 },
              borderRadius: { xs: 4, sm: 5 },
              pb: { xs: 0, sm: 0 },
            }}
          >
            <Box display="flex" alignItems="center" gap={1} mb={3}>
              <IconButton onClick={() => go(null)} aria-label="Back to settings" sx={{ display: { md: 'none' }, ml: -1 }}>
                <BackIcon />
              </IconButton>
              <Box>
                <Typography variant="h6" component="h1" fontWeight={800}>
                  {current.label}
                </Typography>
                <Typography variant="body2" color="text.secondary" display={{ xs: 'none', sm: 'block' }}>
                  {current.hint}
                </Typography>
              </Box>
            </Box>
            <Box pb={{ xs: 2, sm: 3 }}>{body}</Box>
          </Paper>
        </Box>
      </Container>
    </>
  );
};

export default Settings;
