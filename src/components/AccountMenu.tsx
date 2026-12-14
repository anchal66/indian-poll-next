// What opens from the avatar: a dropdown on desktop, a bottom sheet on phones.
import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Avatar, Box, ButtonBase, Divider, Drawer, ListItemIcon, ListItemText, Menu, MenuItem, Typography } from '@mui/material';
import PersonIcon from '@mui/icons-material/PersonOutlineRounded';
import PollIcon from '@mui/icons-material/BarChartRounded';
import AddIcon from '@mui/icons-material/AddCircleOutlineRounded';
import EditIcon from '@mui/icons-material/EditOutlined';
import SettingsIcon from '@mui/icons-material/SettingsOutlined';
import ShieldIcon from '@mui/icons-material/ShieldOutlined';
import HelpIcon from '@mui/icons-material/HelpOutlineRounded';
import LinkIcon from '@mui/icons-material/LinkRounded';
import LogoutIcon from '@mui/icons-material/LogoutRounded';
import { useMe, useProfile } from '../context/ProfileContext';
import { useSnackbar } from '../context/SnackbarContext';
import { logout } from '../services/authService';
import { profilePath } from '../lib/profileUtils';
import { SITE_URL } from '../lib/pollUtils';

interface Props {
  anchor: HTMLElement | null;
  onClose: () => void;
  /** Bottom sheet (phones) instead of a dropdown. */
  sheet?: boolean;
}

const AccountMenu: React.FC<Props> = ({ anchor, onClose, sheet }) => {
  const router = useRouter();
  const { user, profile } = useProfile();
  const me = useMe();
  const { showMessage } = useSnackbar();
  const open = !!anchor;
  const profileHref = profilePath(profile?.username || user?.uid || '');

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const copyLink = async () => {
    onClose();
    const url = `${SITE_URL}${profilePath(profile?.username || user?.uid || '')}`;
    try {
      if (navigator.share && sheet) await navigator.share({ title: `${me.name} on Indian Votes`, url });
      else {
        await navigator.clipboard.writeText(url);
        showMessage('Profile link copied', 'success');
      }
    } catch {
      /* share sheet closed */
    }
  };

  const items: { icon: React.ReactNode; label: string; onClick: () => void; divider?: boolean }[] = [
    { icon: <PersonIcon />, label: 'Profile', onClick: () => go(profileHref) },
    { icon: <PollIcon />, label: 'My polls', onClick: () => go('/mypolls') },
    { icon: <AddIcon />, label: 'Create a poll', onClick: () => go('/create') },
    { icon: <EditIcon />, label: 'Edit profile', onClick: () => go('/settings?tab=profile'), divider: true },
    { icon: <SettingsIcon />, label: 'Settings', onClick: () => go('/settings?tab=account') },
    { icon: <ShieldIcon />, label: 'Privacy and safety', onClick: () => go('/settings?tab=privacy') },
    { icon: <LinkIcon />, label: sheet ? 'Share profile' : 'Copy profile link', onClick: copyLink },
    { icon: <HelpIcon />, label: 'Help and guidelines', onClick: () => go('/guidelines'), divider: true },
    {
      icon: <LogoutIcon />,
      label: 'Sign out',
      onClick: () => {
        onClose();
        logout();
      },
    },
  ];

  const head = (
    <ButtonBase
      onClick={() => go(profileHref)}
      sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 2, py: 1.5, textAlign: 'left', borderRadius: 2 }}
    >
      <Avatar src={me.photo || undefined} alt="" sx={{ width: 48, height: 48 }}>
        {me.name[0]}
      </Avatar>
      <Box minWidth={0}>
        <Typography fontWeight={800} noWrap>
          {me.name}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {me.username ? `@${me.username}` : user?.email}
        </Typography>
        <Typography variant="caption" color="primary.main" fontWeight={700}>
          View profile
        </Typography>
      </Box>
    </ButtonBase>
  );

  const legal = (
    <Box px={2} pt={1} pb={1.25} display="flex" flexWrap="wrap" columnGap={1.5} rowGap={0.25}>
      {[
        ['Terms', '/terms'],
        ['Privacy', '/privacy'],
        ['Cookies', '/cookies'],
        ['Contact', '/contact'],
      ].map(([label, href]) => (
        <Typography key={href} component={Link} href={href} onClick={onClose} variant="caption" color="text.secondary" sx={{ '&:hover': { color: 'text.primary' } }}>
          {label}
        </Typography>
      ))}
      <Typography variant="caption" color="text.secondary">
        © {new Date().getFullYear()} Indian Votes
      </Typography>
    </Box>
  );

  const list = items.map((it) => [
    <MenuItem key={it.label} onClick={it.onClick} sx={{ py: 1.1, px: 2, borderRadius: 2, mx: 0.75 }}>
      <ListItemIcon sx={{ color: 'text.secondary' }}>{it.icon}</ListItemIcon>
      <ListItemText primaryTypographyProps={{ fontWeight: 600 }}>{it.label}</ListItemText>
    </MenuItem>,
    it.divider ? <Divider key={`${it.label}-d`} sx={{ my: 0.75 }} /> : null,
  ]);

  if (sheet) {
    return (
      <Drawer
        anchor="bottom"
        open={open}
        onClose={onClose}
        PaperProps={{
          sx: { borderRadius: '20px 20px 0 0', pb: 'calc(8px + env(safe-area-inset-bottom))', bgcolor: '#131A2A', maxHeight: '88vh' },
        }}
      >
        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'rgba(255,255,255,.2)', mx: 'auto', mt: 1, mb: 0.5 }} />
        {head}
        <Divider sx={{ mb: 0.75 }} />
        <Box role="menu">{list}</Box>
        <Divider sx={{ mt: 0.75 }} />
        {legal}
      </Drawer>
    );
  }

  return (
    <Menu
      anchorEl={anchor}
      open={open}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      PaperProps={{ sx: { width: 300, borderRadius: 4, mt: 1, py: 0.5 } }}
      MenuListProps={{ sx: { py: 0 } }}
    >
      <Box px={0.75}>{head}</Box>
      <Divider sx={{ mb: 0.75 }} />
      {list}
      <Divider sx={{ mt: 0.75 }} />
      {legal}
    </Menu>
  );
};

export default AccountMenu;
