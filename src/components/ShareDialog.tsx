// src/components/ShareDialog.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
  Skeleton,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import XIcon from '@mui/icons-material/X';
import FacebookIcon from '@mui/icons-material/Facebook';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import TelegramIcon from '@mui/icons-material/Telegram';
import RedditIcon from '@mui/icons-material/Reddit';
import EmailIcon from '@mui/icons-material/EmailOutlined';
import LinkIcon from '@mui/icons-material/Link';
import DownloadIcon from '@mui/icons-material/Download';
import IosShareIcon from './ShareIcon';
import InstagramIcon from '@mui/icons-material/Instagram';
import QRCode from 'qrcode';
import type { Poll } from '../types/poll';
import { ogImageUrl, pollUrl, previewImageUrl, SITE_NAME } from '../lib/pollUtils';
import { useSnackbar } from '../context/SnackbarContext';

type Format = 'card' | 'square' | 'story' | 'states';

interface Props {
  open: boolean;
  onClose: () => void;
  poll: Poll;
  /** Optional option(s) the user just voted for, used to personalise the message. */
  votedFor?: string[];
  /** Offer the "By state" image (only when there are results by place to show). */
  hasPlaces?: boolean;
  /** Open on this image format, with this message (e.g. from the "How each state voted" panel). */
  initialFormat?: Format;
  initialMessage?: string;
}

const FORMAT_INFO: Record<Format, { label: string; hint: string; ratio: string }> = {
  card: { label: 'Link card', hint: '1200×630 · X, Facebook, LinkedIn, WhatsApp previews', ratio: '1200 / 630' },
  square: { label: 'Square post', hint: '1080×1080 · Instagram & Facebook feed', ratio: '1 / 1' },
  story: { label: 'Story', hint: '1080×1920 · Instagram / WhatsApp Status / Snapchat', ratio: '9 / 16' },
  states: { label: 'By state', hint: '1080×1350 · how each state voted, for Instagram & WhatsApp', ratio: '4 / 5' },
};

const ShareDialog: React.FC<Props> = ({ open, onClose, poll, votedFor, hasPlaces, initialFormat, initialMessage }) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const { showMessage } = useSnackbar();
  const [tab, setTab] = useState(0);
  const [format, setFormat] = useState<Format>('card');
  const [imgLoaded, setImgLoaded] = useState(false);
  const [qr, setQr] = useState('');
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    if (open) setFormat(initialFormat || 'card');
  }, [open, initialFormat]);

  const defaultMessage = useMemo(() => {
    if (initialMessage) return initialMessage;
    if (votedFor && votedFor.length) {
      return `I just voted for "${votedFor.join(', ')}" on "${poll.title}" 🗳️ What's your pick?`;
    }
    return poll.sharingMessage || `🗳️ ${poll.title} — cast your vote on ${SITE_NAME}!`;
  }, [poll.sharingMessage, poll.title, votedFor, initialMessage]);
  const [message, setMessage] = useState(defaultMessage);
  useEffect(() => setMessage(defaultMessage), [defaultMessage]);

  useEffect(() => setOrigin(window.location.origin), []);
  // Cache-bust on vote count so previews show fresh numbers.
  // The link card uses the same URL as the page's og:image, so opening this dialog warms the
  // cache that WhatsApp/X/Facebook will read when the link is shared.
  const imgSrc = `${origin}${format === 'card' ? previewImageUrl(poll.url) : ogImageUrl(poll.url, format, poll.totalVoters)}`;
  useEffect(() => setImgLoaded(false), [imgSrc]);

  const link = (source?: string) => pollUrl(poll.url, source);

  useEffect(() => {
    if (!open || tab !== 1) return;
    QRCode.toDataURL(link('qr'), { width: 640, margin: 2, color: { dark: '#0B0F1A', light: '#FFFFFF' } }).then(setQr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, poll.url]);

  const enc = encodeURIComponent;
  const targets = [
    { name: 'WhatsApp', icon: <WhatsAppIcon />, color: '#25D366', href: () => `https://wa.me/?text=${enc(`${message}\n${link('whatsapp')}`)}` },
    { name: 'X', icon: <XIcon />, color: '#000000', href: () => `https://twitter.com/intent/tweet?text=${enc(message)}&url=${enc(link('twitter'))}&hashtags=IndianVotes` },
    { name: 'Facebook', icon: <FacebookIcon />, color: '#1877F2', href: () => `https://www.facebook.com/sharer/sharer.php?u=${enc(link('facebook'))}&quote=${enc(message)}` },
    { name: 'LinkedIn', icon: <LinkedInIcon />, color: '#0A66C2', href: () => `https://www.linkedin.com/sharing/share-offsite/?url=${enc(link('linkedin'))}` },
    { name: 'Telegram', icon: <TelegramIcon />, color: '#229ED9', href: () => `https://t.me/share/url?url=${enc(link('telegram'))}&text=${enc(message)}` },
    { name: 'Reddit', icon: <RedditIcon />, color: '#FF4500', href: () => `https://www.reddit.com/submit?url=${enc(link('reddit'))}&title=${enc(poll.title)}` },
    { name: 'Email', icon: <EmailIcon />, color: '#64748B', href: () => `mailto:?subject=${enc(poll.title)}&body=${enc(`${message}\n\n${link('email')}`)}` },
  ];

  const copy = async (text: string, what = 'Link') => {
    try {
      await navigator.clipboard.writeText(text);
      showMessage(`${what} copied`, 'success');
    } catch {
      showMessage('Could not copy — please copy it manually.', 'error');
    }
  };

  const fetchImageFile = async () => {
    const res = await fetch(imgSrc);
    if (!res.ok) throw new Error('Could not generate the share image.');
    const blob = await res.blob();
    return new File([blob], `${poll.url}-${format}.png`, { type: 'image/png' });
  };

  const downloadImage = async () => {
    try {
      const file = await fetchImageFile();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e: any) {
      showMessage(e.message, 'error');
    }
  };

  /** Shares the actual image file through the OS share sheet (Instagram, WhatsApp Status, etc. on phones). */
  const shareImage = async () => {
    try {
      const file = await fetchImageFile();
      const data = { files: [file], title: poll.title, text: `${message}\n${link('share_image')}` };
      if (navigator.canShare && navigator.canShare(data)) {
        await navigator.share(data);
      } else {
        await downloadImage();
        showMessage('Image saved — post it to Instagram or your status, then add the link.', 'info');
      }
    } catch (e: any) {
      if (e?.name !== 'AbortError') showMessage(e.message || 'Sharing failed', 'error');
    }
  };

  const nativeShare = async () => {
    try {
      if (navigator.share) await navigator.share({ title: poll.title, text: message, url: link('native') });
      else await copy(`${message}\n${link()}`, 'Message');
    } catch (e: any) {
      if (e?.name !== 'AbortError') showMessage('Sharing failed', 'error');
    }
  };

  const embedCode = `<iframe src="${origin || ''}/embed/${poll.url}" width="100%" height="${
    poll.type === 'image' || poll.type === 'versus' ? 620 : 460
  }" style="border:0;border-radius:16px;max-width:640px" title="${poll.title.replace(/"/g, '&quot;')}" loading="lazy"></iframe>`;

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} maxWidth="md" fullWidth>
      <DialogTitle sx={{ pr: 6 }}>
        Share this poll
        <IconButton onClick={onClose} aria-label="Close" sx={{ position: 'absolute', right: 12, top: 12 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 3 }} variant="scrollable">
        <Tab label="Social" />
        <Tab label="QR code" />
        <Tab label="Embed" />
      </Tabs>
      <DialogContent sx={{ pt: 3 }}>
        {tab === 0 && (
          <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.1fr) minmax(0, 1fr)' }} gap={3}>
            <Box>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={format}
                onChange={(_, v) => v && setFormat(v)}
                sx={{ mb: 1.5, flexWrap: 'wrap' }}
              >
                {(Object.keys(FORMAT_INFO) as Format[]).filter((f) => f !== 'states' || hasPlaces).map((f) => (
                  <ToggleButton key={f} value={f} sx={{ textTransform: 'none', px: 1.5 }}>
                    {FORMAT_INFO[f].label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Box
                sx={{
                  position: 'relative',
                  aspectRatio: FORMAT_INFO[format].ratio,
                  maxHeight: format === 'story' ? 420 : format === 'states' ? 460 : undefined,
                  mx: format === 'story' || format === 'states' ? 'auto' : 0,
                  borderRadius: 3,
                  overflow: 'hidden',
                  bgcolor: 'rgba(255,255,255,0.04)',
                }}
              >
                {!imgLoaded && <Skeleton variant="rectangular" sx={{ position: 'absolute', inset: 0, height: '100%' }} />}
                {origin && (
                  <Box
                    component="img"
                    src={imgSrc}
                    alt="Share image preview"
                    onLoad={() => setImgLoaded(true)}
                    sx={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                )}
              </Box>
              <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                {FORMAT_INFO[format].hint}. Results update automatically.
              </Typography>
              <Box display="flex" gap={1} mt={1.5} flexWrap="wrap">
                <Button variant="contained" startIcon={<InstagramIcon />} onClick={shareImage}>
                  Share image
                </Button>
                <Button variant="outlined" color="inherit" startIcon={<DownloadIcon />} onClick={downloadImage}>
                  Download
                </Button>
              </Box>
            </Box>

            <Box>
              <TextField
                label="Message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                multiline
                minRows={3}
                fullWidth
              />
              <Box display="grid" gridTemplateColumns="repeat(4, 1fr)" gap={1.5} mt={2}>
                {targets.map((t) => (
                  <Box
                    key={t.name}
                    component="a"
                    href={t.href()}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, '&:hover > div': { transform: 'translateY(-2px)' } }}
                  >
                    <Box
                      sx={{
                        width: 52,
                        height: 52,
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        bgcolor: t.color,
                        color: '#fff',
                        border: t.name === 'X' ? '1px solid rgba(255,255,255,.25)' : 'none',
                        transition: 'transform .15s',
                      }}
                    >
                      {t.icon}
                    </Box>
                    <Typography variant="caption">{t.name}</Typography>
                  </Box>
                ))}
                <Box
                  component="button"
                  onClick={nativeShare}
                  sx={{ all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}
                >
                  <Box sx={{ width: 52, height: 52, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'rgba(255,255,255,0.1)' }}>
                    <IosShareIcon />
                  </Box>
                  <Typography variant="caption">More</Typography>
                </Box>
              </Box>
              <Box display="flex" gap={1} mt={2.5}>
                <TextField value={link()} size="small" fullWidth InputProps={{ readOnly: true }} />
                <Button variant="outlined" color="inherit" startIcon={<LinkIcon />} onClick={() => copy(link('copy'))}>
                  Copy
                </Button>
              </Box>
            </Box>
          </Box>
        )}

        {tab === 1 && (
          <Box display="flex" flexDirection="column" alignItems="center" gap={2} py={2}>
            <Typography color="text.secondary" textAlign="center">
              Print it on posters, show it on screen at events, or add it to slides — scanning opens the poll.
            </Typography>
            {qr ? (
              <Box component="img" src={qr} alt="QR code for this poll" sx={{ width: 260, height: 260, borderRadius: 3 }} />
            ) : (
              <Skeleton variant="rectangular" width={260} height={260} />
            )}
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              disabled={!qr}
              href={qr}
              download={`${poll.url}-qr.png`}
            >
              Download QR code
            </Button>
          </Box>
        )}

        {tab === 2 && (
          <Box>
            <Typography color="text.secondary" mb={2}>
              Paste this into any website or blog. Visitors can vote right inside the embed and see live results.
            </Typography>
            <TextField value={embedCode} multiline minRows={4} fullWidth InputProps={{ readOnly: true, sx: { fontFamily: 'monospace', fontSize: 13 } }} />
            <Box display="flex" justifyContent="flex-end" mt={1.5}>
              <Tooltip title="Copy embed code">
                <Button variant="contained" onClick={() => copy(embedCode, 'Embed code')}>
                  Copy code
                </Button>
              </Tooltip>
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ShareDialog;
