// "How each state voted": results split by Indian state/UT and by country, from approximate voter location.
import React, { useMemo, useState } from 'react';
import { Box, Button, Paper, Tab, Tabs, Tooltip, Typography, alpha } from '@mui/material';
import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import IosShareIcon from '@mui/icons-material/IosShare';
import type { Poll } from '../types/poll';
import { formatPercent, optionColor, optionLabel } from '../lib/pollUtils';
import { MIN_PLACE_VOTERS, biggestSplit, leaderIndex, summarizeGeo, type GeoStats, type PlaceResult } from '../lib/geo';

interface Props {
  poll: Poll;
  stats: GeoStats;
  onShare?: () => void;
}

const TOP = 8;

const PlaceRow: React.FC<{ poll: Poll; place: PlaceResult }> = ({ poll, place }) => {
  const votes = place.counts.reduce((s, v) => s + v, 0);
  const lead = leaderIndex(place.counts);
  return (
    <Box py={1.25} sx={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
      <Box display="flex" justifyContent="space-between" alignItems="baseline" gap={1} mb={0.75}>
        <Typography fontWeight={700} fontSize={15} noWrap>
          {place.name}{' '}
          <Typography component="span" variant="caption" color="text.secondary">
            {place.voters.toLocaleString('en-IN')} {place.voters === 1 ? 'voter' : 'voters'}
          </Typography>
        </Typography>
        {lead >= 0 && (
          <Typography fontSize={13} fontWeight={700} color={optionColor(lead)} noWrap sx={{ maxWidth: '55%' }}>
            {optionLabel(poll.options[lead], lead)} · {formatPercent(place.counts[lead], votes)}
          </Typography>
        )}
      </Box>
      <Box display="flex" height={10} borderRadius={5} overflow="hidden" bgcolor="rgba(255,255,255,0.06)" role="img" aria-label={`${place.name}: ${poll.options.map((o, i) => `${optionLabel(o, i)} ${formatPercent(place.counts[i] || 0, votes)}`).join(', ')}`}>
        {poll.options.map((o, i) =>
          place.counts[i] > 0 ? (
            <Tooltip key={o.id} title={`${optionLabel(o, i)}: ${formatPercent(place.counts[i], votes)} (${place.counts[i]})`}>
              <Box sx={{ width: `${(place.counts[i] / Math.max(1, votes)) * 100}%`, bgcolor: optionColor(i), transition: 'width .6s ease' }} />
            </Tooltip>
          ) : null,
        )}
      </Box>
    </Box>
  );
};

const PlaceResults: React.FC<Props> = ({ poll, stats, onShare }) => {
  const summary = useMemo(() => summarizeGeo(stats, poll.options.length), [stats, poll.options.length]);
  const [tab, setTab] = useState<'states' | 'countries'>('states');
  const [all, setAll] = useState(false);

  const hasStates = summary.states.length > 0;
  const hasCountries = summary.countries.length > 1;
  if (summary.locatedVoters === 0) return null;

  const current = tab === 'states' || !hasCountries ? 'states' : 'countries';
  const rows = current === 'states' ? [...summary.states, ...(summary.otherStates ? [summary.otherStates] : [])] : summary.countries;
  const split = biggestSplit(poll, current === 'states' ? summary.states : summary.countries);

  return (
    <Paper id="by-state" sx={{ mt: 3, p: { xs: 2.5, sm: 4 }, borderRadius: 5 }}>
      <Box display="flex" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
        <Typography variant="h5" component="h2" display="flex" alignItems="center" gap={1}>
          <PlaceIcon /> {current === 'states' ? 'How each state voted' : 'How each country voted'}
        </Typography>
        {onShare && (hasStates || hasCountries) && (
          <Button size="small" variant="outlined" color="inherit" startIcon={<IosShareIcon />} onClick={onShare}>
            Share this
          </Button>
        )}
      </Box>

      {split && (
        <Typography mt={1.5} fontSize={16} fontWeight={600}>
          {split}
        </Typography>
      )}

      {/* Legend */}
      <Box display="flex" gap={1.5} flexWrap="wrap" mt={2}>
        {poll.options.map((o, i) => (
          <Box key={o.id} display="flex" alignItems="center" gap={0.75}>
            <Box width={10} height={10} borderRadius="50%" bgcolor={optionColor(i)} />
            <Typography variant="caption" color="text.secondary">
              {optionLabel(o, i)}
            </Typography>
          </Box>
        ))}
      </Box>

      {(summary.india && summary.abroad) && (
        <Box mt={2} sx={{ p: 1.5, pt: 0.5, borderRadius: 3, bgcolor: alpha('#ffffff', 0.03) }}>
          <PlaceRow poll={poll} place={summary.india} />
          <PlaceRow poll={poll} place={summary.abroad} />
        </Box>
      )}

      {hasCountries && (
        <Tabs value={current} onChange={(_, v) => setTab(v)} sx={{ mt: 2, minHeight: 0, '& .MuiTab-root': { minHeight: 0, py: 1 } }}>
          <Tab value="states" label="Indian states" />
          <Tab value="countries" label="Countries" />
        </Tabs>
      )}

      <Box mt={1}>
        {rows.length === 0 ? (
          <Typography color="text.secondary" py={2}>
            {current === 'states'
              ? `Each state appears once ${MIN_PLACE_VOTERS} people from it have voted. Share the poll to fill the map!`
              : `Each country appears once ${MIN_PLACE_VOTERS} people from it have voted.`}
          </Typography>
        ) : (
          (all ? rows : rows.slice(0, TOP)).map((p) => <PlaceRow key={p.key} poll={poll} place={p} />)
        )}
        {rows.length > TOP && (
          <Button color="inherit" size="small" onClick={() => setAll((v) => !v)} sx={{ mt: 1 }}>
            {all ? 'Show fewer' : `Show all ${rows.length}`}
          </Button>
        )}
      </Box>

      <Typography variant="caption" color="text.secondary" display="block" mt={2}>
        Based on each voter’s approximate location from their internet connection, so it can be off (VPNs, travel).
        Places with fewer than {MIN_PLACE_VOTERS} voters are grouped. {summary.locatedVoters.toLocaleString('en-IN')} of{' '}
        {poll.totalVoters.toLocaleString('en-IN')} votes have a location (votes cast before this feature don’t).
      </Typography>
    </Paper>
  );
};

export default PlaceResults;
