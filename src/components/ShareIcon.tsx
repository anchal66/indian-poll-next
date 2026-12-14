import React from 'react';
import { SvgIcon, SvgIconProps } from '@mui/material';

/** Paper-plane "send" icon used for every share action (replaces the iOS share glyph). */
const ShareIcon: React.FC<SvgIconProps> = (props) => (
  <SvgIcon {...props} viewBox="0 0 24 24">
    <path
      d="M21.4 2.6 10.6 13.4M21.4 2.6l-6.9 18.6a.6.6 0 0 1-1.1 0l-2.8-7.8-7.8-2.8a.6.6 0 0 1 0-1.1l18.6-6.9Z"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </SvgIcon>
);

export default ShareIcon;
