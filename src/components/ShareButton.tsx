import React, { useState } from 'react';
import { Button, ButtonProps, IconButton, Tooltip } from '@mui/material';
import ShareIcon from './ShareIcon';
import type { Poll } from '../types/poll';
import ShareDialog from './ShareDialog';

interface ShareButtonProps {
  poll: Poll;
  iconOnly?: boolean;
  /** Low-key text button for a post's action bar. */
  action?: boolean;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
}

const ShareButton: React.FC<ShareButtonProps> = ({ poll, iconOnly, action, variant = 'outlined', size }) => {
  const [open, setOpen] = useState(false);
  const openDialog = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  };
  return (
    <>
      {iconOnly ? (
        <Tooltip title="Share">
          <IconButton onClick={openDialog} aria-label="Share poll" size={size}>
            <ShareIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : action ? (
        <Button
          color="inherit"
          size="small"
          startIcon={<ShareIcon sx={{ transition: 'transform .2s' }} />}
          onClick={openDialog}
          sx={{
            color: 'text.secondary',
            fontWeight: 600,
            '&:hover': { color: poll.accent, bgcolor: 'rgba(255,255,255,.04)' },
            '&:hover svg': { transform: 'translate(2px,-2px)' },
          }}
        >
          Share
        </Button>
      ) : (
        <Button variant={variant} color={variant === 'contained' ? 'primary' : 'inherit'} startIcon={<ShareIcon />} onClick={openDialog} size={size}>
          Share
        </Button>
      )}
      {open && <ShareDialog open={open} onClose={() => setOpen(false)} poll={poll} />}
    </>
  );
};

export default ShareButton;
