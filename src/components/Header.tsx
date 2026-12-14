// src/components/Header.tsx
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/router';
import {
  AppBar,
  Toolbar,
  Button,
  Box,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  Typography,
  Divider,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import ExploreIcon from '@mui/icons-material/ExploreOutlined';
import { completeRedirectSignIn, useAuth } from '../services/authService';

const Header: React.FC = () => {
  const { user, googleSignIn, logout } = useAuth();
  const router = useRouter();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => {
    completeRedirectSignIn();
  }, []);

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        backgroundColor: 'rgba(11,15,26,0.75)',
        backdropFilter: 'blur(14px)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        border: 'none',
        borderRadius: 0,
      }}
    >
      <Toolbar sx={{ justifyContent: 'space-between', minHeight: 64, gap: 1 }}>
        <Link href="/" aria-label="Indian Votes home">
          <Box display="flex" alignItems="center" gap={1}>
            <Image src="/logo.png" alt="" width={40} height={40} style={{ objectFit: 'contain' }} priority />
            <Typography
              variant="h6"
              sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}
            >
              Indian<span style={{ color: '#FF9933' }}>Votes</span>
            </Typography>
          </Box>
        </Link>

        <Box display="flex" alignItems="center" gap={0.5}>
          <Button
            component={Link}
            href="/#explore"
            color="inherit"
            startIcon={<ExploreIcon />}
            sx={{ display: { xs: 'none', md: 'inline-flex' } }}
          >
            Explore
          </Button>
          <Button component={Link} href="/create" variant="contained" color="primary" startIcon={<AddIcon />} sx={{ display: { xs: 'none', md: 'inline-flex' } }}>
            Create poll
          </Button>
          {user ? (
            <>
              <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Account menu" sx={{ ml: 0.5, display: { xs: 'none', md: 'inline-flex' } }}>
                <Avatar src={user.photoURL || undefined} alt={user.displayName || 'You'} sx={{ width: 34, height: 34 }}>
                  {(user.displayName || user.email || '?')[0]}
                </Avatar>
              </IconButton>
              <Menu
                anchorEl={anchor}
                open={!!anchor}
                onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              >
                <Box px={2} py={1}>
                  <Typography fontWeight={700}>{user.displayName || 'Signed in'}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {user.email}
                  </Typography>
                </Box>
                <Divider />
                <MenuItem
                  onClick={() => {
                    setAnchor(null);
                    router.push('/mypolls');
                  }}
                >
                  <ListItemIcon>
                    <DashboardIcon fontSize="small" />
                  </ListItemIcon>
                  My polls
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    setAnchor(null);
                    logout();
                  }}
                >
                  <ListItemIcon>
                    <LogoutIcon fontSize="small" />
                  </ListItemIcon>
                  Sign out
                </MenuItem>
              </Menu>
            </>
          ) : (
            <Button color="inherit" onClick={googleSignIn} sx={{ display: { xs: 'none', md: 'inline-flex' } }}>
              Sign in
            </Button>
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Header;
