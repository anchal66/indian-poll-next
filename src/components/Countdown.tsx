import React, { useEffect, useState } from 'react';
import { Chip, ChipProps } from '@mui/material';
import TimerIcon from '@mui/icons-material/TimerOutlined';
import { timeLeft } from '../lib/pollUtils';

/** Live countdown chip; renders nothing for polls without an end date. */
const Countdown: React.FC<{ endsAt: number | null; closed?: boolean; size?: ChipProps['size'] }> = ({ endsAt, closed, size = 'small' }) => {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    if (endsAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  if (closed) return <Chip size={size} icon={<TimerIcon />} label="Ended" />;
  if (endsAt === null || now === null) return null;
  const label = timeLeft(endsAt, now);
  const urgent = endsAt - now < 3600_000 && endsAt > now;
  return <Chip size={size} icon={<TimerIcon />} label={label} color={urgent ? 'warning' : 'default'} variant={urgent ? 'filled' : 'outlined'} />;
};

export default Countdown;
