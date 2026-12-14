import React from 'react';
import LegalPage, { A, Callout, P, UL, type LegalSection } from '../components/LegalPage';
import { CONTACT_EMAIL, GRIEVANCE_EMAIL, JURISDICTION_CITY, OPERATOR } from '../lib/legal';

const courts = JURISDICTION_CITY ? `the courts at ${JURISDICTION_CITY}, India` : 'the competent courts in India';

const sections: LegalSection[] = [
  {
    id: 'agreement',
    title: 'Agreeing to these terms',
    body: (
      <>
        <P>
          Indian Votes (&quot;Indian Votes&quot;, &quot;we&quot;, &quot;us&quot;) is run by {OPERATOR}. These Terms of Service are an agreement between you and us
          about using indianvotes.com and anything else we offer (the &quot;Service&quot;). By creating an account or using the Service, you agree to these
          Terms, our <A href="/privacy">Privacy Policy</A>, our <A href="/guidelines">Community Guidelines</A> and our <A href="/cookies">Cookie Policy</A>,
          which are all part of this agreement.
        </P>
        <P>If you don&apos;t agree, please don&apos;t use the Service.</P>
      </>
    ),
  },
  {
    id: 'eligibility',
    title: 'Who can use Indian Votes',
    body: (
      <UL>
        <li>You must be at least 13 years old.</li>
        <li>
          If you are under 18, you may use Indian Votes only with the consent and supervision of a parent or legal guardian, who agrees to these Terms on
          your behalf.
        </li>
        <li>You must not be barred from using the Service under any law that applies to you, and we must not have previously banned you.</li>
        <li>Each person may have only one account. Accounts are personal and may not be sold, rented or shared.</li>
      </UL>
    ),
  },
  {
    id: 'account',
    title: 'Your account',
    body: (
      <>
        <P>
          You sign in with your Google account. You are responsible for keeping that account secure and for everything that happens under your Indian Votes
          account. Tell us straight away at <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A> if you think someone else has used it.
        </P>
        <P>
          The information on your profile must not be false or misleading. You may not pretend to be someone else, an organisation, a government body or
          Indian Votes staff. Clearly labelled fan or parody profiles are allowed if they can&apos;t be mistaken for the real person.
        </P>
        <P>
          Usernames are not owned. We may change or reclaim a username, for example if it impersonates someone, infringes a trademark, breaks our Guidelines,
          or has been inactive for a long time.
        </P>
      </>
    ),
  },
  {
    id: 'content',
    title: 'Your content and the licence you give us',
    body: (
      <>
        <P>
          You own the polls, images, comments and profile information you post (&quot;your content&quot;). You are responsible for it, and you confirm that you
          have the rights needed to post it.
        </P>
        <P>
          So that we can run the Service, you give us a worldwide, non-exclusive, royalty-free, transferable and sub-licensable licence to host, store,
          reproduce, display, adapt (for example, resize images or turn a poll into a share image) and distribute your content, on the Service and when
          promoting it. This licence ends when you delete the content or your account, except for content other people have already shared or embedded,
          and copies we must keep by law.
        </P>
        <P>
          Polls and comments are public. Other people can view, vote on, share and embed them, and search engines can index them. Don&apos;t post anything you
          want to keep private.
        </P>
      </>
    ),
  },
  {
    id: 'polls',
    title: 'Polls are opinions, not surveys',
    body: (
      <>
        <Callout>
          <P>
            <b>Results on Indian Votes are not scientific.</b> Anyone can vote, so results show what the people who chose to vote think. They are not an
            opinion poll, survey or prediction in the professional sense, and they are not official.
          </P>
        </Callout>
        <UL>
          <li>
            You must not present Indian Votes results as a scientific survey, an official result, or the view of any organisation, or use them to mislead
            anyone (for example, about who is winning an election).
          </li>
          <li>
            Election polls must follow Indian election law, including the Representation of the People Act, 1951 (such as section 126A on exit polls) and the
            directions of the Election Commission of India. You must not publish or share exit-poll style results during a period when the law forbids it.
          </li>
          <li>We may label, limit, pause, close or remove polls, especially about elections, to comply with the law or the directions of an authority.</li>
          <li>Polls must be real questions people can vote on. Greetings, tests and meaningless posts are removed.</li>
        </UL>
      </>
    ),
  },
  {
    id: 'rules',
    title: 'What you must not do',
    body: (
      <>
        <P>
          Follow our <A href="/guidelines">Community Guidelines</A>. In line with the Information Technology (Intermediary Guidelines and Digital Media Ethics
          Code) Rules, 2021, you must not post, share or store anything that:
        </P>
        <UL>
          <li>belongs to someone else and you have no right to;</li>
          <li>
            is obscene, pornographic, paedophilic, invades someone&apos;s privacy (including bodily privacy), insults or harasses on the basis of gender, is
            racially or ethnically objectionable, relates to or encourages money laundering or gambling, or is otherwise against the law;
          </li>
          <li>is harmful to children;</li>
          <li>infringes any patent, trademark, copyright or other proprietary right;</li>
          <li>
            deceives or misleads about where it comes from, or knowingly and intentionally spreads misinformation or information that is patently false,
            untrue or misleading;
          </li>
          <li>impersonates another person;</li>
          <li>
            threatens the unity, integrity, defence, security or sovereignty of India, friendly relations with other countries or public order, incites any
            offence, prevents the investigation of an offence, or insults another nation;
          </li>
          <li>contains software viruses or any code designed to interrupt, destroy or limit any computer resource;</li>
          <li>violates any law in force.</li>
        </UL>
        <P>You also must not:</P>
        <UL>
          <li>use more than one account, bots or scripts to vote, comment, like or report, or buy, sell or trade votes or engagement;</li>
          <li>scrape or bulk-collect data from the Service, or other people&apos;s personal data, without our written permission;</li>
          <li>try to get around our security, rate limits, moderation or bans, or interfere with the Service or other people&apos;s use of it;</li>
          <li>use the Service to send spam, advertising or commercial messages people didn&apos;t ask for.</li>
        </UL>
      </>
    ),
  },
  {
    id: 'moderation',
    title: 'Moderation and enforcement',
    body: (
      <>
        <P>
          We use automated tools, including AI models, and human review to find content that breaks these Terms or our Guidelines. We may remove or hide
          content, limit features, or suspend or end accounts, with or without notice, where we reasonably believe it is needed to protect people, the
          Service or to follow the law. Where we can, we tell you why.
        </P>
        <P>
          We act on valid orders from courts and government agencies within the time the law requires, and on complaints about content that exposes
          someone&apos;s private area, shows nudity or a sexual act, or is an impersonation in electronic form, within 24 hours of receiving the complaint.
        </P>
        <P>
          If you think we made a mistake, write to our Grievance Officer at <A href={`mailto:${GRIEVANCE_EMAIL}`}>{GRIEVANCE_EMAIL}</A>.
        </P>
      </>
    ),
  },
  {
    id: 'grievances',
    title: 'Reports and grievances',
    body: (
      <P>
        You can report polls and comments with the Report button. For any other complaint, including about these Terms or how we handled a report, contact
        our Grievance Officer (details on <A href="/contact">Contact &amp; Grievances</A>). We acknowledge complaints within 24 hours and aim to resolve them
        within 15 days, as the IT Rules, 2021 require.
      </P>
    ),
  },
  {
    id: 'ip',
    title: 'Our name, brand and code',
    body: (
      <P>
        The Indian Votes name, logo and look are ours. You may not use them in a way that suggests we endorse you or are connected with you. The source code
        of the website is published as open source and may be used under the licence in its repository; that licence does not cover our name, logo or
        other people&apos;s content on the Service.
      </P>
    ),
  },
  {
    id: 'third-parties',
    title: 'Other services and links',
    body: (
      <P>
        Sign-in is provided by Google, and profiles and polls can link to other websites. Those services have their own terms and privacy policies, and we
        are not responsible for them.
      </P>
    ),
  },
  {
    id: 'disclaimers',
    title: 'Disclaimers',
    body: (
      <>
        <P>
          Indian Votes is an intermediary under the Information Technology Act, 2000. Content on the Service is posted by its users. We don&apos;t check,
          endorse or guarantee it, and it doesn&apos;t represent our views.
        </P>
        <P>
          The Service is provided &quot;as is&quot; and &quot;as available&quot;. To the extent the law allows, we make no promises that it will always be
          available, error-free or secure, or that results, counts or content are accurate or complete.
        </P>
      </>
    ),
  },
  {
    id: 'liability',
    title: 'Limits on our liability',
    body: (
      <>
        <P>
          To the extent the law allows, we are not liable for any indirect, incidental, special, consequential or punitive damages, or for any loss of
          profits, data, goodwill or reputation, arising from your use of the Service or from content or conduct of other users.
        </P>
        <P>
          To the extent the law allows, our total liability to you for any claim about the Service is limited to ₹1,000 (one thousand rupees). Nothing in
          these Terms limits liability that cannot be limited by law.
        </P>
      </>
    ),
  },
  {
    id: 'indemnity',
    title: 'Indemnity',
    body: (
      <P>
        If someone makes a claim against us because of your content, your use of the Service or your breach of these Terms or the law, you agree to
        compensate us for the reasonable losses and costs (including legal fees) that result, to the extent the law allows.
      </P>
    ),
  },
  {
    id: 'ending',
    title: 'Ending this agreement',
    body: (
      <P>
        You can stop using Indian Votes and delete your account at any time from <A href="/settings?tab=data">Settings → Your data</A>. We may suspend or
        end your access if you break these Terms, if the law requires it, or if we stop offering the Service. Sections that by their nature should continue
        (such as the licence for content already shared, disclaimers, limits on liability and governing law) continue after the agreement ends.
      </P>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <P>
        We may update these Terms. If a change is important, we will tell you on the Service before it takes effect, and we may ask you to accept the new
        Terms. If you keep using the Service after a change takes effect, the new Terms apply. The date at the top shows the latest version.
      </P>
    ),
  },
  {
    id: 'law',
    title: 'Governing law and disputes',
    body: (
      <P>
        These Terms are governed by the laws of India. Before going to court, please contact us so we can try to resolve the issue. Any dispute that we
        can&apos;t resolve will be subject to the exclusive jurisdiction of {courts}.
      </P>
    ),
  },
  {
    id: 'general',
    title: 'General',
    body: (
      <P>
        These Terms and the policies they mention are the whole agreement between you and us about the Service. If any part is found unenforceable, the rest
        stays in force. If we don&apos;t enforce a part, that is not a waiver. You may not transfer your rights under these Terms; we may transfer ours, for
        example to a company that takes over the Service.
      </P>
    ),
  },
];

const Terms: React.FC = () => (
  <LegalPage
    title="Terms of Service"
    description="The rules for using Indian Votes: who can use it, what you can post, how polls and moderation work, and your rights and ours."
    intro={
      <Callout>
        <P>
          <b>In short:</b> be 13 or older (with a parent&apos;s okay if you&apos;re under 18), use one account, post your own honest opinions, respect people,
          and don&apos;t present our polls as scientific or official results. You own what you post; you let us show it on Indian Votes.
        </P>
      </Callout>
    }
    sections={sections}
  />
);

export default Terms;
