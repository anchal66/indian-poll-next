// App-style bottom tab bar for phones: Home, Search, Create, My polls.
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Avatar, Box, ButtonBase, Divider, Menu, MenuItem, Typography } from '@mui/material';
import HomeIcon from '@mui/icons-material/HomeRounded';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import SearchIcon from '@mui/icons-material/SearchRounded';
import AddIcon from '@mui/icons-material/AddRounded';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlineRounded';
import PollIcon from '@mui/icons-material/BarChartRounded';
import { useAuth } from '../services/authService';

/** Home listens for this to open and focus its search box. */
export const SEARCH_EVENT = 'iv:search';

export const MOBILE_NAV_HEIGHT = 64;

const item = {
  flex: 1,
  height: '100%',
  flexDirection: 'column',
  gap: 0.25,
  color: 'text.secondary',
  fontSize: 11,
  fontWeight: 600,
  '&.active': { color: 'text.primary' },
} as const;

const MobileNav: React.FC = () => {
  const router = useRouter();
  const path = router.pathname;
  const { user, googleSignIn, logout } = useAuth();
  const [menu, setMenu] = useState<HTMLElement | null>(null);

  const openSearch = () => {
    if (path === '/') window.dispatchEvent(new Event(SEARCH_EVENT));
    else router.push('/?search=1');
  };

  return (
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        display: { xs: 'flex', md: 'none' },
        position: 'fixed',
        insetInline: 0,
        bottom: 0,
        zIndex: 1100,
        height: `calc(${MOBILE_NAV_HEIGHT}px + env(safe-area-inset-bottom))`,
        pb: 'env(safe-area-inset-bottom)',
        alignItems: 'center',
        bgcolor: 'rgba(11,15,26,.9)',
        backdropFilter: 'blur(16px)',
        borderTop: '1px solid rgba(255,255,255,.08)',
      }}
    >
      <ButtonBase component={Link} href="/" className={path === '/' ? 'active' : ''} sx={item} aria-label="Home">
        {path === '/' ? <HomeIcon /> : <HomeOutlinedIcon />}
        <Typography fontSize="inherit" fontWeight="inherit">Home</Typography>
      </ButtonBase>
      <ButtonBase onClick={openSearch} sx={item} aria-label="Search">
        <SearchIcon />
        <Typography fontSize="inherit" fontWeight="inherit">Search</Typography>
      </ButtonBase>
      <Box flex={1} display="flex" justifyContent="center">
        <ButtonBase
          component={Link}
          href="/create"
          aria-label="Create a poll"
          sx={{
            width: 52,
            height: 40,
            borderRadius: 3,
            color: '#1a0f00',
            background: 'linear-gradient(135deg, #FF9933 0%, #FFB566 100%)',
            boxShadow: '0 6px 20px rgba(255,153,51,.35)',
          }}
        >
          <AddIcon sx={{ fontSize: 28 }} />
        </ButtonBase>
      </Box>
      <ButtonBase component={Link} href="/mypolls" className={path === '/mypolls' ? 'active' : ''} sx={item} aria-label="My polls">
        <PollIcon />
        <Typography fontSize="inherit" fontWeight="inherit">My polls</Typography>
      </ButtonBase>
      {user ? (
        <ButtonBase onClick={(e) => setMenu(e.currentTarget)} sx={item} aria-label="Account">
          <Avatar src={user.photoURL || undefined} alt="" sx={{ width: 24, height: 24, fontSize: 12 }}>
            {(user.displayName || '?')[0]}
          </Avatar>
          <Typography fontSize="inherit" fontWeight="inherit">Me</Typography>
        </ButtonBase>
      ) : (
        <ButtonBase onClick={googleSignIn} sx={item} aria-label="Sign in">
          <PersonOutlinedIcon />
          <Typography fontSize="inherit" fontWeight="inherit">Sign in</Typography>
        </ButtonBase>
      )}
      <Menu
        anchorEl={menu}
        open={!!menu}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Box px={2} py={1}>
          <Typography fontWeight={700}>{user?.displayName || 'Signed in'}</Typography>
          <Typography variant="body2" color="text.secondary">
            {user?.email}
          </Typography>
        </Box>
        <Divider />
        <MenuItem
          onClick={() => {
            setMenu(null);
            logout();
          }}
        >
          Sign out
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default MobileNav;
