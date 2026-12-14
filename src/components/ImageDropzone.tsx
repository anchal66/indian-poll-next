// src/components/ImageDropzone.tsx
import React, { useRef, useState } from 'react';
import { Box, IconButton, Typography, LinearProgress, Tooltip, TextField, Button } from '@mui/material';
import AddPhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import CloseIcon from '@mui/icons-material/Close';
import LinkIcon from '@mui/icons-material/Link';
import { uploadPollImage } from '../services/uploadService';

interface Props {
  value?: string;
  onChange: (url: string) => void;
  uid: string | null;
  onNeedSignIn: () => void;
  onError: (msg: string) => void;
  label?: string;
  aspect?: string;
  compact?: boolean;
  maxSide?: number;
}

const ImageDropzone: React.FC<Props> = ({ value, onChange, uid, onNeedSignIn, onError, label = 'Add image', aspect = '16 / 9', compact, maxSide }) => {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const [urlMode, setUrlMode] = useState(false);
  const [urlText, setUrlText] = useState('');

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    if (!uid) {
      onNeedSignIn();
      return;
    }
    setProgress(0);
    try {
      const url = await uploadPollImage(file, uid, setProgress, maxSide);
      onChange(url);
    } catch (e: any) {
      onError(e?.message || 'Upload failed');
    } finally {
      setProgress(null);
    }
  };

  const pick = () => (uid ? input.current?.click() : onNeedSignIn());

  const applyUrl = () => {
    const u = urlText.trim();
    if (!/^https?:\/\/\S+$/i.test(u)) {
      onError('Please paste a full image link starting with https://');
      return;
    }
    onChange(u);
    setUrlMode(false);
    setUrlText('');
  };

  return (
    <Box>
      <Box
        role="button"
        tabIndex={0}
        aria-label={value ? 'Change image' : label}
        onClick={() => progress === null && pick()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && pick()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        onPaste={(e) => handleFile(e.clipboardData.files?.[0])}
        sx={{
          position: 'relative',
          aspectRatio: aspect,
          width: '100%',
          borderRadius: compact ? 2 : 3,
          overflow: 'hidden',
          cursor: 'pointer',
          border: '2px dashed',
          borderColor: drag ? 'primary.main' : value ? 'transparent' : 'rgba(255,255,255,0.15)',
          bgcolor: drag ? 'rgba(255,153,51,0.08)' : 'rgba(255,255,255,0.03)',
          display: 'grid',
          placeItems: 'center',
          transition: 'border-color .15s, background-color .15s',
          '&:hover': { borderColor: 'primary.main' },
          '&:focus-visible': { outline: '2px solid #FF9933', outlineOffset: 2 },
        }}
      >
        {value ? (
          <Box component="img" src={value} alt="" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <Box textAlign="center" color="text.secondary" p={1}>
            <AddPhotoIcon sx={{ fontSize: compact ? 26 : 36 }} />
            {!compact && (
              <>
                <Typography fontWeight={600} color="text.primary">
                  {label}
                </Typography>
                <Typography variant="caption">Drag & drop, paste, or click · JPG/PNG/WebP up to 10 MB</Typography>
              </>
            )}
          </Box>
        )}
        {progress !== null && (
          <Box sx={{ position: "absolute", inset: 0, bgcolor: "rgba(0,0,0,.6)", display: "grid", placeItems: "center" }}>
            <Box width="70%">
              <Typography variant="caption" display="block" textAlign="center" mb={0.5}>
                Uploading… {progress}%
              </Typography>
              <LinearProgress variant={progress ? 'determinate' : 'indeterminate'} value={progress} />
            </Box>
          </Box>
        )}
        {value && progress === null && (
          <Tooltip title="Remove image">
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              sx={{ position: 'absolute', top: 6, right: 6, bgcolor: 'rgba(0,0,0,.6)', '&:hover': { bgcolor: 'rgba(0,0,0,.8)' } }}
              aria-label="Remove image"
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }} />
      </Box>
      {!compact &&
        (urlMode ? (
          <Box display="flex" gap={1} mt={1}>
            <TextField size="small" fullWidth autoFocus placeholder="https://…/image.jpg" value={urlText} onChange={(e) => setUrlText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyUrl())} />
            <Button onClick={applyUrl} variant="outlined" color="inherit">
              Use
            </Button>
          </Box>
        ) : (
          <Button size="small" color="inherit" startIcon={<LinkIcon />} onClick={() => setUrlMode(true)} sx={{ mt: 0.5, color: 'text.secondary' }}>
            Use an image link instead
          </Button>
        ))}
    </Box>
  );
};

export default ImageDropzone;
