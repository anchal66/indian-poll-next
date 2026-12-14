import React, { useState } from 'react';
import { Button, ButtonProps, IconButton, Tooltip } from '@mui/material';
import ShareIcon from '@mui/icons-material/IosShare';
import type { Poll } from '../types/poll';
import ShareDialog from './ShareDialog';

interface ShareButtonProps {
  poll: Poll;
  iconOnly?: boolean;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
}

const ShareButton: React.FC<ShareButtonProps> = ({ poll, iconOnly, variant = 'outlined', size }) => {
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
