// Text clamped to a few lines with an Instagram-style "more" link that shows the rest.
// The link appears only when the text is actually cut off.
import React, { useEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Typography, TypographyProps } from '@mui/material';

interface Props extends Omit<TypographyProps, 'children'> {
  lines?: number;
  children: React.ReactNode;
}

const MoreText: React.FC<Props> = ({ lines = 3, children, sx, ...rest }) => {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const check = () => setCut(el.scrollHeight - el.clientHeight > 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, children]);

  return (
    <Box>
      <Typography
        ref={ref}
        {...rest}
        sx={{
          wordBreak: 'break-word',
          overflowWrap: 'anywhere',
          ...(open ? {} : { display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }),
          ...(sx as object),
        }}
      >
        {children}
      </Typography>
      {cut && !open && (
        <ButtonBase
          onClick={() => setOpen(true)}
          sx={{ color: 'text.secondary', fontWeight: 700, fontSize: 14, mt: 0.25, borderRadius: 1, '&:hover': { color: 'text.primary' } }}
        >
          more
        </ButtonBase>
      )}
    </Box>
  );
};

export default MoreText;
