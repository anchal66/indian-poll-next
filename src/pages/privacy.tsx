import React from 'react';
import LegalPage, { A, Callout, P, UL, type LegalSection } from '../components/LegalPage';
import { GRIEVANCE_EMAIL, OPERATOR, PRIVACY_EMAIL } from '../lib/legal';

const sections: LegalSection[] = [
  {
    id: 'who',
    title: 'Who we are',
    body: (
      <P>
        Indian Votes is run by {OPERATOR} (&quot;we&quot;, &quot;us&quot;). For the purposes of the Digital Personal Data Protection Act, 2023 (&quot;DPDP
        Act&quot;) and the Information Technology Act, 2000, we are the Data Fiduciary for the personal data described here. This policy explains what we
        collect, why, who we share it with, and the choices and rights you have.
      </P>
    ),
  },
  {
    id: 'collect',
    title: 'What we collect',
    body: (
      <>
        <P>
          <b>When you sign in with Google:</b> your name, email address, profile picture and Google account ID. We never see your Google password.
        </P>
        <P>
          <b>What you add to your profile:</b> username, bio, pronouns, location, website, links to your other social profiles and profile picture. Birth
          date and gender are optional and private.
        </P>
        <P>
          <b>What you post:</b> polls (with their images, tags and settings), comments, likes and reports.
        </P>
        <P>
          <b>Your votes:</b> which option(s) you chose on each poll, linked privately to your account so you can vote only once. Polls show only totals. Your
          vote appears next to your comments on that poll unless you turn this off in <A href="/settings?tab=privacy">Privacy and safety</A>.
        </P>
        <P>
          <b>Approximate location:</b> when you vote, our hosting provider works out your state or country from your IP address. We add your vote to that
          place&apos;s total (to show results by state) and store the place with your private vote record. We don&apos;t store your IP address or precise
          location.
        </P>
        <P>
          <b>On your device:</b> small pieces of data in your browser&apos;s storage, such as your sign-in session and which polls you voted on. See the{' '}
          <A href="/cookies">Cookie Policy</A>.
        </P>
        <P>
          <b>Technical data:</b> our hosting and cloud providers keep standard server logs (such as IP address, browser type and the pages requested) for
          security and to keep the Service running.
        </P>
      </>
    ),
  },
  {
    id: 'use',
    title: 'How we use it',
    body: (
      <UL>
        <li>To run your account and show your profile, polls and comments.</li>
        <li>To count each person&apos;s vote once and show results, including results by state.</li>
        <li>
          To keep Indian Votes safe: we check new polls, comments and profiles with automated tools, including AI models, to find content that breaks our
          Guidelines, and we review reports.
        </li>
        <li>To suggest a category, tags and similar polls while you create a poll.</li>
        <li>To prevent spam, fake accounts and vote manipulation, and to enforce our Terms.</li>
        <li>To answer your requests and send important notices about the Service.</li>
        <li>To meet our legal obligations and respond to lawful requests from authorities.</li>
      </UL>
    ),
  },
  {
    id: 'not',
    title: 'What we don’t do',
    body: (
      <UL>
        <li>We don&apos;t sell your personal data.</li>
        <li>We don&apos;t show ads and don&apos;t use advertising or tracking cookies.</li>
        <li>We don&apos;t show your email, birth date, gender or how you voted on a poll (apart from your own comments, if you allow it).</li>
        <li>We don&apos;t do behavioural tracking or targeted advertising aimed at children.</li>
      </UL>
    ),
  },
  {
    id: 'basis',
    title: 'Why we’re allowed to',
    body: (
      <P>
        We process your personal data on the basis of the consent you give when you sign up, which you can withdraw at any time by deleting your account,
        and for the legitimate uses the DPDP Act allows, such as complying with the law, court orders and requests from government agencies. Withdrawing
        consent doesn&apos;t affect processing that happened before.
      </P>
    ),
  },
  {
    id: 'public',
    title: 'What other people can see',
    body: (
      <>
        <P>
          Your profile (name, username, picture, bio, pronouns, location, website, social links and the month you joined), your polls, your comments (with
          your vote, if you allow it) and the number of likes are public. Anyone can see them, share them and embed polls, and search engines can index them
          unless you ask them not to in <A href="/settings?tab=privacy">Privacy and safety</A>.
        </P>
      </>
    ),
  },
  {
    id: 'share',
    title: 'Who we share it with',
    body: (
      <>
        <P>We use trusted service providers who process data for us, under contracts, only to run the Service:</P>
        <UL>
          <li>
            <b>Google (Firebase and Google Cloud)</b>: sign-in, database, file storage and server functions.
          </li>
          <li>
            <b>Google (Gemini AI models)</b>: checking content against our Guidelines and suggesting tags and similar polls. The text and images being
            checked are sent for analysis.
          </li>
          <li>
            <b>Vercel</b>: hosting the website and working out the approximate location for votes.
          </li>
        </UL>
        <P>
          We also share data when the law requires it (for example, with law enforcement under a valid legal request), to protect people&apos;s safety or our
          rights, or as part of a merger or sale of the Service, in which case this policy continues to apply.
        </P>
      </>
    ),
  },
  {
    id: 'transfers',
    title: 'Where your data is stored',
    body: (
      <P>
        Our providers may store and process data in India and in other countries. Where data is transferred outside India, we do so as the DPDP Act allows
        and expect our providers to protect it to the standard described here.
      </P>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep it',
    body: (
      <>
        <P>
          We keep your data while your account is active. When you delete your account, we delete your profile, polls (with their votes and discussions),
          comments, likes, private vote records and uploaded pictures straight away. Vote totals on other people&apos;s polls stay, but are no longer linked
          to you.
        </P>
        <P>
          Some records are kept longer where the law requires: under the IT Rules, 2021, we may keep removed content and basic registration details for 180
          days for investigation purposes, and we keep reports and moderation records for safety. Server logs and backups are deleted on their normal cycle.
        </P>
      </>
    ),
  },
  {
    id: 'rights',
    title: 'Your rights and choices',
    body: (
      <>
        <P>Under the DPDP Act you have the right to:</P>
        <UL>
          <li>
            <b>Access</b> a summary of your data: download it any time from <A href="/settings?tab=data">Settings → Your data</A>.
          </li>
          <li>
            <b>Correct and update</b> it: edit your profile and details in <A href="/settings?tab=profile">Settings</A>.
          </li>
          <li>
            <b>Erase</b> it and withdraw consent: delete your account from <A href="/settings?tab=data">Settings → Your data</A>.
          </li>
          <li>
            <b>Nominate</b> someone to exercise your rights if you die or become unable to: write to us.
          </li>
          <li>
            <b>Grievance redressal</b>: complain to our Grievance Officer, and if you&apos;re not satisfied, to the Data Protection Board of India.
          </li>
        </UL>
        <P>
          For anything you can&apos;t do yourself in Settings, write to <A href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</A> from the email on your
          account. We may ask you to confirm it&apos;s you.
        </P>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <P>
        You must be 13 or older to use Indian Votes, and users under 18 need the consent of a parent or legal guardian. We don&apos;t knowingly collect data
        from children under 13. If you believe a child is using Indian Votes without the required consent, write to{' '}
        <A href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</A> and we will delete the account.
      </P>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: (
      <P>
        We protect data with encrypted connections (HTTPS), strict database access rules that let only you read your private details, and limited access
        for our team. No system is perfectly secure; if a breach affects your personal data, we will tell you and the authorities as the law requires.
      </P>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: (
      <P>
        We may update this policy. If a change is important, we will tell you on the Service before it takes effect, and ask for your consent again where the
        law requires.
      </P>
    ),
  },
  {
    id: 'contact',
    title: 'Contact and Grievance Officer',
    body: (
      <P>
        Privacy questions: <A href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</A>. Complaints: our Grievance Officer at{' '}
        <A href={`mailto:${GRIEVANCE_EMAIL}`}>{GRIEVANCE_EMAIL}</A>. Full details are on <A href="/contact">Contact &amp; Grievances</A>.
      </P>
    ),
  },
];

const Privacy: React.FC = () => (
  <LegalPage
    title="Privacy Policy"
    description="What Indian Votes collects, why, who we share it with, how long we keep it, and how to download or delete your data."
    intro={
      <Callout>
        <P>
          <b>In short:</b> we use your Google name, email and photo to make your account. Your profile, polls and comments are public; your email, birth
          date, gender and individual votes are private. Polls only show totals. We don&apos;t sell your data or show ads, and you can download or delete
          everything from Settings.
        </P>
      </Callout>
    }
    sections={sections}
  />
);

export default Privacy;
