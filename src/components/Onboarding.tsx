// One short step after the first Google sign-in: confirm name, pick a username, accept the Terms.
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  FormControlLabel,
  InputAdornment,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/CheckCircleRounded';
import { useProfile } from '../context/ProfileContext';
import { useSnackbar } from '../context/SnackbarContext';
import { createProfile, isUsernameAvailable } from '../services/profileService';
import { logout } from '../services/authService';
import { suggestUsername, usernameProblem } from '../lib/profileUtils';
import { LIMITS } from '../types/profile';

type Check = 'idle' | 'checking' | 'ok' | 'taken';

const Onboarding: React.FC = () => {
  const { user, needsSetup } = useProfile();
  const { showMessage } = useSnackbar();
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [check, setCheck] = useState<Check>('idle');
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const touched = useRef(false);

  // Prefill from Google, and find a free username to suggest.
  useEffect(() => {
    if (!needsSetup || !user) return;
    touched.current = false;
    setName((user.displayName || '').slice(0, LIMITS.name));
    setAgreed(false);
    let cancelled = false;
    (async () => {
      const base = suggestUsername(user.displayName || '', user.email || '');
      let pick = base;
      for (let i = 0; i < 4; i++) {
        if (await isUsernameAvailable(pick).catch(() => true)) break;
        pick = `${base}${Math.floor(100 + Math.random() * 9900)}`.slice(0, 15);
      }
      if (!cancelled && !touched.current) setUsername(pick);
    })();
    return () => {
      cancelled = true;
    };
  }, [needsSetup, user]);

  const problem = username ? usernameProblem(username) : '';
  useEffect(() => {
    if (!username || problem) {
      setCheck('idle');
      return;
    }
    setCheck('checking');
    const t = setTimeout(() => {
      isUsernameAvailable(username, user?.uid)
        .then((ok) => setCheck(ok ? 'ok' : 'taken'))
        .catch(() => setCheck('idle'));
    }, 350);
    return () => clearTimeout(t);
  }, [username, problem, user?.uid]);

  if (!needsSetup || !user) return null;

  const ready = name.trim().length > 0 && !problem && check === 'ok' && agreed && !saving;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setSaving(true);
    try {
      await createProfile(user, { name, username });
      showMessage(`Welcome to Indian Votes, ${name.trim().split(' ')[0]}! 🎉`, 'success');
    } catch (err: any) {
      showMessage(err.message || 'Something went wrong. Please try again.', 'error');
      setCheck('taken');
    } finally {
      setSaving(false);
    }
  };

  const help =
    problem ||
    (check === 'taken' ? 'That username is taken.' : check === 'ok' ? `indianvotes.com/u/${username}` : 'Letters, numbers and _ only.');

  return (
    <Dialog
      open
      fullScreen={phone}
      maxWidth="xs"
      fullWidth
      aria-labelledby="onboarding-title"
      PaperProps={{ sx: { borderRadius: phone ? 0 : 5, overflow: 'hidden' } }}
    >
      <Box component="form" onSubmit={submit} display="flex" flexDirection="column" minHeight={phone ? '100%' : undefined}>
        <Box
          sx={{
            height: 96,
            background: 'linear-gradient(135deg, rgba(255,153,51,.85) 0%, rgba(255,181,102,.55) 45%, rgba(34,197,94,.45) 100%)',
          }}
        />
        <Box px={3} pb={3} mt={-5} flex={1} display="flex" flexDirection="column">
          <Avatar src={user.photoURL || undefined} alt="" sx={{ width: 84, height: 84, border: '4px solid #131A2A', fontSize: 34 }}>
            {(name || '?')[0]}
          </Avatar>
          <Typography id="onboarding-title" variant="h5" fontWeight={800} mt={1.5}>
            Welcome to Indian Votes
          </Typography>
          <Typography color="text.secondary" variant="body2" mt={0.5} mb={2.5}>
            Confirm your name and pick a username. You can change both later, and add a bio and links from your profile.
          </Typography>

          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, LIMITS.name))}
            fullWidth
            required
            autoComplete="name"
            inputProps={{ maxLength: LIMITS.name }}
          />
          <TextField
            label="Username"
            value={username}
            onChange={(e) => {
              touched.current = true;
              setUsername(e.target.value.toLowerCase().replace(/\s/g, '').slice(0, 15));
            }}
            fullWidth
            required
            sx={{ mt: 2 }}
            error={!!problem || check === 'taken'}
            helperText={help}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            InputProps={{
              startAdornment: <InputAdornment position="start">@</InputAdornment>,
              endAdornment:
                check === 'checking' ? (
                  <CircularProgress size={18} />
                ) : check === 'ok' && !problem ? (
                  <CheckIcon color="success" fontSize="small" />
                ) : null,
            }}
          />

          <FormControlLabel
            sx={{ mt: 2, alignItems: 'flex-start', mx: 0 }}
            control={<Checkbox checked={agreed} onChange={(e) => setAgreed(e.target.checked)} sx={{ mt: -0.75, ml: -1.25 }} />}
            label={
              <Typography variant="body2" color="text.secondary">
                I&apos;m at least 13 and agree to the{' '}
                <Link href="/terms" target="_blank" style={{ color: '#FF9933' }}>
                  Terms
                </Link>
                ,{' '}
                <Link href="/privacy" target="_blank" style={{ color: '#FF9933' }}>
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link href="/guidelines" target="_blank" style={{ color: '#FF9933' }}>
                  Community Guidelines
                </Link>
                . If I&apos;m under 18, my parent or guardian agrees too.
              </Typography>
            }
          />
          <Typography variant="caption" color="text.secondary" mt={1.5} display="block">
            We use your Google name, photo and email to set up your account. Your email is never shown on your profile.
          </Typography>

          <Box mt="auto" pt={3} display="flex" flexDirection="column" gap={1}>
            <Button type="submit" variant="contained" size="large" disabled={!ready} fullWidth>
              {saving ? <CircularProgress size={22} color="inherit" /> : 'Continue'}
            </Button>
            <Button color="inherit" onClick={() => logout()} sx={{ color: 'text.secondary' }} disabled={saving}>
              Not now, sign out
            </Button>
          </Box>
        </Box>
      </Box>
    </Dialog>
  );
};

export default Onboarding;
