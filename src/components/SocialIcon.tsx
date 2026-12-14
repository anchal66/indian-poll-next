import React from 'react';
import { SvgIcon, type SvgIconProps } from '@mui/material';
import XIcon from '@mui/icons-material/X';
import InstagramIcon from '@mui/icons-material/Instagram';
import FacebookIcon from '@mui/icons-material/Facebook';
import YouTubeIcon from '@mui/icons-material/YouTube';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import type { LinkKey } from '../types/profile';

const ThreadsIcon: React.FC<SvgIconProps> = (props) => (
  <SvgIcon {...props} viewBox="0 0 24 24">
    <path d="M12.2 22h-.01c-3 0-5.3-1-6.86-2.96C3.94 17.3 3.22 14.9 3.2 12c.02-2.9.74-5.3 2.13-7.04C6.9 3 9.2 2 12.19 2h.01c2.3.02 4.22.61 5.71 1.77 1.4 1.08 2.39 2.63 2.93 4.6l-1.7.47c-.92-3.32-3.26-5.02-6.94-5.05-2.43.02-4.27.79-5.47 2.28-1.12 1.4-1.7 3.42-1.72 6 .02 2.58.6 4.6 1.72 6 1.2 1.5 3.04 2.26 5.47 2.28 2.19-.02 3.64-.53 4.85-1.71 1.38-1.35 1.35-3 .9-4.03-.26-.6-.73-1.1-1.37-1.48-.16 1.15-.52 2.08-1.08 2.78-.75.93-1.8 1.44-3.14 1.51-1.01.06-1.99-.18-2.75-.68-.9-.59-1.43-1.5-1.49-2.56-.11-2.08 1.54-3.58 4.1-3.73.91-.05 1.76-.01 2.55.12-.1-.62-.31-1.12-.63-1.47-.43-.49-1.1-.74-1.98-.75h-.03c-.71 0-1.67.2-2.28 1.1l-1.46-.98c.82-1.22 2.15-1.89 3.74-1.89h.04c2.68.02 4.27 1.66 4.43 4.52.09.04.18.08.27.12 1.25.59 2.17 1.48 2.65 2.57.67 1.53.73 4.02-1.3 6-1.55 1.52-3.43 2.2-6.09 2.22Zm.85-9.78c-.2 0-.41 0-.62.02-1.53.09-2.48.79-2.43 1.78.06 1.04 1.21 1.52 2.32 1.46 1.02-.05 2.34-.45 2.57-3.07a8.6 8.6 0 0 0-1.84-.19Z" />
  </SvgIcon>
);

const ICONS: Record<LinkKey, React.FC<SvgIconProps>> = {
  x: XIcon,
  instagram: InstagramIcon,
  facebook: FacebookIcon,
  youtube: YouTubeIcon,
  linkedin: LinkedInIcon,
  threads: ThreadsIcon,
};

const SocialIcon: React.FC<{ site: LinkKey } & SvgIconProps> = ({ site, ...rest }) => {
  const Icon = ICONS[site];
  return <Icon {...rest} />;
};

export default SocialIcon;
