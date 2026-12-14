import React from 'react';
import { Box, Paper, Typography } from '@mui/material';
import MailIcon from '@mui/icons-material/MailOutlineRounded';
import GavelIcon from '@mui/icons-material/GavelRounded';
import ShieldIcon from '@mui/icons-material/PrivacyTipOutlined';
import FlagIcon from '@mui/icons-material/OutlinedFlagRounded';
import LegalPage, { A, P, UL, type LegalSection } from '../components/LegalPage';
import { CONTACT_EMAIL, GRIEVANCE_EMAIL, GRIEVANCE_OFFICER, OPERATOR, POSTAL_ADDRESS, PRIVACY_EMAIL } from '../lib/legal';

const Card: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({ icon, title, children }) => (
  <Paper sx={{ p: 2.5, borderRadius: '18px', display: 'flex', gap: 1.75, alignItems: 'flex-start', height: '100%' }}>
    <Box color="primary.main" mt={0.25}>
      {icon}
    </Box>
    <Box minWidth={0}>
      <Typography fontWeight={800}>{title}</Typography>
      <Box mt={0.5} color="text.secondary" fontSize={15} lineHeight={1.6}>
        {children}
      </Box>
    </Box>
  </Paper>
);

const sections: LegalSection[] = [
  {
    id: 'reach',
    title: 'How to reach us',
    body: (
      <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }} gap={2} mb={2}>
        <Card icon={<MailIcon />} title="General help">
          Questions about your account or the site: <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>
        </Card>
        <Card icon={<ShieldIcon />} title="Privacy requests">
          Your data and privacy rights: <A href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</A>
        </Card>
        <Card icon={<FlagIcon />} title="Report a poll or comment">
          Use the <b>Report</b> button on the poll or comment. It&apos;s the fastest way.
        </Card>
        <Card icon={<GavelIcon />} title="Complaints and legal">
          Grievances, appeals and orders from authorities: <A href={`mailto:${GRIEVANCE_EMAIL}`}>{GRIEVANCE_EMAIL}</A>
        </Card>
      </Box>
    ),
  },
  {
    id: 'grievance',
    title: 'Grievance Officer',
    body: (
      <>
        <P>
          In line with the Information Technology Act, 2000, the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021
          and the Digital Personal Data Protection Act, 2023, our Grievance Officer handles complaints about content on Indian Votes, our moderation
          decisions and the handling of your personal data.
        </P>
        <Paper sx={{ p: 2.5, borderRadius: '18px', mb: 2 }}>
          {GRIEVANCE_OFFICER && (
            <Typography fontWeight={800} fontSize={17}>
              {GRIEVANCE_OFFICER}
            </Typography>
          )}
          <Typography color="text.secondary">Grievance Officer, {OPERATOR}</Typography>
          <Typography mt={1}>
            Email: <A href={`mailto:${GRIEVANCE_EMAIL}`}>{GRIEVANCE_EMAIL}</A>
          </Typography>
          {POSTAL_ADDRESS && (
            <Typography mt={0.5} sx={{ whiteSpace: 'pre-line' }}>
              {POSTAL_ADDRESS}
            </Typography>
          )}
        </Paper>
        <P>When you write, please include:</P>
        <UL>
          <li>your name and the email address on your Indian Votes account (if you have one);</li>
          <li>a link to the poll, comment or profile you are writing about;</li>
          <li>what the problem is and what you would like us to do.</li>
        </UL>
        <P>
          We acknowledge every complaint within 24 hours and aim to resolve it within 15 days. Complaints about content that exposes someone&apos;s private
          area, shows nudity or a sexual act, or impersonates someone are acted on within 24 hours. If you&apos;re not satisfied with how we handled a
          privacy complaint, you can approach the Data Protection Board of India.
        </P>
      </>
    ),
  },
  {
    id: 'authorities',
    title: 'Requests from authorities',
    body: (
      <P>
        Courts, government agencies and law enforcement can send orders and requests to <A href={`mailto:${GRIEVANCE_EMAIL}`}>{GRIEVANCE_EMAIL}</A>. We
        respond within the time the law requires.
      </P>
    ),
  },
  {
    id: 'safety',
    title: 'If someone is in danger',
    body: (
      <P>
        If someone is in immediate danger, call 112. For mental-health support, Tele-MANAS is free and open 24×7 on 14416. For cyber crime, report at{' '}
        <A href="https://cybercrime.gov.in">cybercrime.gov.in</A> or call 1930.
      </P>
    ),
  },
];

const Contact: React.FC = () => (
  <LegalPage
    title="Contact & Grievances"
    description="How to reach Indian Votes for help, privacy requests, reports and complaints, and how to contact our Grievance Officer."
    sections={sections}
    undated
  />
);

export default Contact;
