// "Lock in your vote?" sheet shown before a one-tap vote counts, so a misclick never becomes a vote.
// Slides up from the bottom on phones, a centred card on larger screens.
import React, { useRef, useState } from 'react';
import { Box, Button, Checkbox, Dialog, FormControlLabel, Slide, Typography, alpha } from '@mui/material';
import type { TransitionProps } from '@mui/material/transitions';
import LockIcon from '@mui/icons-material/LockOutlined';
import HowToVoteIcon from '@mui/icons-material/HowToVoteRounded';
import type { Poll, PollOption } from '../types/poll';
import { optionLabel } from '../lib/pollUtils';

const SKIP_KEY = 'iv-skip-vote-confirm';

/** True when the reader ticked "Don't ask me again". */
export const skipVoteConfirm = () => {
  try {
    return localStorage.getItem(SKIP_KEY) === '1';
  } catch {
    return false;
  }
};

const SlideUp = React.forwardRef(function SlideUp(props: TransitionProps & { children: React.ReactElement }, ref: React.Ref<unknown>) {
  return <Slide direction="up" ref={ref} {...props} />;
});

interface Props {
  poll: Poll;
  option: PollOption | null;
  onCancel: () => void;
  onConfirm: () => void;
}

const VoteConfirm: React.FC<Props> = ({ poll, option: current, onCancel, onConfirm }) => {
  const [dontAsk, setDontAsk] = useState(false);
  // Keep showing the last choice while the sheet animates away.
  const last = useRef<PollOption | null>(null);
  if (current) last.current = current;
  const option = current || last.current;
  const index = option ? poll.options.findIndex((o) => o.id === option.id) : 0;
  const label = option ? optionLabel(option, index) : '';
  const accent = poll.accent;

  const confirm = () => {
    if (dontAsk) {
      try {
        localStorage.setItem(SKIP_KEY, '1');
      } catch {
        /* private mode: just ask again next time */
      }
    }
    onConfirm();
  };

  return (
    <Dialog
      open={!!current}
      onClose={onCancel}
      TransitionComponent={SlideUp}
      fullWidth
      maxWidth="xs"
      aria-labelledby="vote-confirm-title"
      onClick={(e) => e.stopPropagation()}
      sx={{
        '& .MuiDialog-container': { alignItems: { xs: 'flex-end', sm: 'center' } },
        '& .MuiBackdrop-root': { backdropFilter: 'blur(4px)', backgroundColor: 'rgba(5,8,15,.6)' },
      }}
      PaperProps={{
        sx: {
          m: { xs: 0, sm: 2 },
          width: { xs: '100%', sm: undefined },
          maxWidth: { xs: '100%', sm: 420 },
          borderRadius: { xs: '24px 24px 0 0', sm: 5 },
          overflow: 'hidden',
          pb: { xs: 'env(safe-area-inset-bottom)', sm: 0 },
          background: `linear-gradient(180deg, ${alpha(accent, 0.16)}, #131A2A 38%)`,
          border: `1px solid ${alpha(accent, 0.25)}`,
        },
      }}
    >
      {/* Grab handle on phones */}
      <Box display={{ xs: 'flex', sm: 'none' }} justifyContent="center" pt={1.25}>
        <Box width={40} height={4} borderRadius={2} bgcolor="rgba(255,255,255,.2)" />
      </Box>

      <Box px={3} pt={{ xs: 2, sm: 3 }} pb={3} textAlign="center">
        <Box
          sx={{
            width: 56,
            height: 56,
            mx: 'auto',
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            bgcolor: alpha(accent, 0.18),
            color: accent,
            boxShadow: `0 0 0 8px ${alpha(accent, 0.07)}`,
          }}
        >
          <HowToVoteIcon sx={{ fontSize: 30 }} />
        </Box>
        <Typography id="vote-confirm-title" variant="h6" fontWeight={800} mt={2}>
          Lock in your vote?
        </Typography>
        <Typography variant="body2" color="text.secondary" mt={0.5} sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {poll.title}
        </Typography>

        {option && (
          <Box
            mt={2.5}
            sx={{
              borderRadius: 4,
              overflow: 'hidden',
              border: `2px solid ${accent}`,
              bgcolor: alpha(accent, 0.1),
              textAlign: 'left',
              animation: 'iv-pop .35s ease-out',
            }}
          >
            {option.imageUrl && (
              <Box component="img" src={option.imageUrl} alt="" sx={{ width: '100%', height: 170, objectFit: 'cover', display: 'block' }} />
            )}
            <Box display="flex" alignItems="center" gap={1.25} px={2} py={1.5}>
              <Box sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: accent, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#131A2A' }} />
              </Box>
              <Typography fontWeight={800} fontSize={17} sx={{ wordBreak: 'break-word' }}>
                {label}
              </Typography>
            </Box>
          </Box>
        )}

        <Typography variant="caption" color="text.secondary" display="flex" alignItems="center" justifyContent="center" gap={0.5} mt={1.5}>
          <LockIcon sx={{ fontSize: 14 }} /> Votes are final and can&apos;t be changed later.
        </Typography>

        <Box display="grid" gridTemplateColumns="minmax(0, 1fr) minmax(0, 1.4fr)" gap={1.25} mt={2.5}>
          <Button variant="outlined" color="inherit" size="large" onClick={onCancel} sx={{ borderColor: 'rgba(255,255,255,.18)' }}>
            Cancel
          </Button>
          <Button variant="contained" size="large" onClick={confirm} autoFocus>
            Confirm vote
          </Button>
        </Box>
        <FormControlLabel
          sx={{ mt: 1, color: 'text.secondary', '& .MuiFormControlLabel-label': { fontSize: 13 } }}
          control={<Checkbox size="small" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} />}
          label="Don't ask me again"
        />
      </Box>
    </Dialog>
  );
};

export default VoteConfirm;
