import React from 'react';
import LegalPage, { A, Callout, P, UL, type LegalSection } from '../components/LegalPage';
import { GRIEVANCE_EMAIL } from '../lib/legal';

const sections: LegalSection[] = [
  {
    id: 'spirit',
    title: 'Debate ideas, respect people',
    body: (
      <>
        <P>
          Indian Votes is where India argues, laughs and makes up its mind. Ask anything, vote honestly and make your case in the comments. Disagreement is
          welcome: strong opinions, criticism of leaders, parties and governments, and satire are all part of a healthy democracy.
        </P>
        <P>What isn&apos;t welcome is attacking people for who they are, threatening them, or tricking others.</P>
      </>
    ),
  },
  {
    id: 'allowed',
    title: 'What’s welcome',
    body: (
      <UL>
        <li>Political opinions from any side, and support for or opposition to any party, leader or policy.</li>
        <li>Criticism, satire and humour about public figures, institutions and companies.</li>
        <li>Sensitive questions asked honestly, about religion, caste, reservation, borders, elections or protests.</li>
        <li>Fun, everyday polls: food, films, cricket, festivals, money, life.</li>
      </UL>
    ),
  },
  {
    id: 'quality',
    title: 'Polls must make sense',
    body: (
      <>
        <P>Every poll should be a real question people can answer. We remove polls that are:</P>
        <UL>
          <li>greetings or small talk (&quot;hello&quot;, &quot;how are you&quot;, &quot;good morning&quot;);</li>
          <li>tests, random letters or keyboard mashing (&quot;test 123&quot;, &quot;asdf&quot;);</li>
          <li>questions whose options have nothing to do with them, or options that are all meaningless.</li>
        </UL>
        <P>Short, simple or silly is fine, as long as it makes sense: &quot;Tea or coffee?&quot; is a great poll.</P>
      </>
    ),
  },
  {
    id: 'hate',
    title: 'No hate',
    body: (
      <P>
        Don&apos;t attack, dehumanise, use slurs against, or call for excluding people because of their religion, caste, ethnicity, region, nationality,
        language, gender, sexual orientation or disability.
      </P>
    ),
  },
  {
    id: 'harassment',
    title: 'No harassment or bullying',
    body: (
      <UL>
        <li>No abuse, insults or slurs aimed at another user.</li>
        <li>No sexual, obscene or degrading abuse of anyone, including politicians and celebrities, or their families.</li>
        <li>No sharing anyone&apos;s private details, such as phone numbers, addresses or ID documents.</li>
        <li>Criticising what a public figure says or does is fine, however harsh. Abusing them is not.</li>
      </UL>
    ),
  },
  {
    id: 'violence',
    title: 'No violence or threats',
    body: (
      <P>
        Don&apos;t threaten anyone, call for violence or riots, or praise violent attacks or terrorist groups. Don&apos;t encourage suicide or self-harm. If
        you or someone you know is struggling, please reach out to Tele-MANAS on 14416 (free, 24×7) or a trusted person nearby.
      </P>
    ),
  },
  {
    id: 'sexual',
    title: 'No sexual content, and zero tolerance for child abuse',
    body: (
      <P>
        No nudity, pornography or sexual content, in text or images. Any content that sexualises or harms children is removed immediately, the account is
        banned and we report it to the authorities.
      </P>
    ),
  },
  {
    id: 'manipulation',
    title: 'No spam or manipulation',
    body: (
      <UL>
        <li>One person, one account, one vote. No fake accounts, bots or scripts.</li>
        <li>No buying, selling or trading votes, likes or comments, and no coordinated campaigns to fake results.</li>
        <li>No ads, scams, money-making offers or business contact numbers.</li>
      </UL>
    ),
  },
  {
    id: 'misinformation',
    title: 'No harmful misinformation',
    body: (
      <>
        <P>Opinions and predictions are fine. We remove content that knowingly spreads false information that can cause real harm, especially:</P>
        <UL>
          <li>wrong information about how, when or where to vote, or fake notices from the Election Commission or other authorities;</li>
          <li>fake &quot;official&quot; or &quot;exit poll&quot; results presented as real;</li>
          <li>dangerous health claims and hoaxes that could cause panic or violence.</li>
        </UL>
      </>
    ),
  },
  {
    id: 'elections',
    title: 'Election polls',
    body: (
      <P>
        Polls about elections are welcome, but they are opinions of the people who vote, not scientific surveys. Don&apos;t present them as official or as a
        prediction. During the periods when Indian law restricts publishing exit polls, don&apos;t create or share exit-poll style results; we may pause or
        hide such polls.
      </P>
    ),
  },
  {
    id: 'impersonation',
    title: 'Be yourself',
    body: (
      <P>
        Don&apos;t pretend to be another person, an organisation, a government body or Indian Votes staff. Fan and parody accounts must say so clearly in
        their name or bio.
      </P>
    ),
  },
  {
    id: 'legal',
    title: 'Respect the law and other people’s work',
    body: (
      <P>
        Don&apos;t post anything illegal, such as selling drugs or weapons or promoting gambling, and don&apos;t post images or text you don&apos;t have the
        right to use.
      </P>
    ),
  },
  {
    id: 'enforcement',
    title: 'What happens when something breaks the rules',
    body: (
      <UL>
        <li>New polls, comments and profiles are checked automatically. Anything that breaks these guidelines is hidden, and its author sees why.</li>
        <li>You can edit a hidden poll or profile to fix it; it is checked again.</li>
        <li>Repeated or serious breaks can lead to losing features, suspension or a permanent ban.</li>
        <li>
          Think we got it wrong? Write to <A href={`mailto:${GRIEVANCE_EMAIL}`}>{GRIEVANCE_EMAIL}</A> and a person will look at it.
        </li>
      </UL>
    ),
  },
  {
    id: 'report',
    title: 'See something? Report it',
    body: (
      <P>
        Use the Report button on any poll or comment. Reports are private. For urgent safety issues, or anything else, see{' '}
        <A href="/contact">Contact &amp; Grievances</A>.
      </P>
    ),
  },
];

const Guidelines: React.FC = () => (
  <LegalPage
    title="Community Guidelines"
    description="How to keep Indian Votes a place where India can debate freely: what's welcome, what's not, and what happens when someone breaks the rules."
    intro={
      <Callout>
        <P>
          <b>In short:</b> argue about ideas, not people. Be honest, use one account, post real questions, and don&apos;t spread hate, threats, sexual
          content, spam or harmful lies.
        </P>
      </Callout>
    }
    sections={sections}
  />
);

export default Guidelines;
