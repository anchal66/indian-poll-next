// src/types/poll.ts

/**
 * single   – classic one-answer poll
 * multiple – voters may pick up to `maxChoices` answers
 * image    – every option is a picture (grid of image cards)
 * versus   – exactly two picture options shown head-to-head ("This or That")
 */
export type PollType = 'single' | 'multiple' | 'image' | 'versus';

/** When voters can see results. */
export type ResultsVisibility = 'always' | 'after-vote' | 'after-close';

export interface PollOption {
  id: string;
  text: string;
  votes: number;
  imageUrl?: string;
}

export interface Poll {
  id: string;
  title: string;
  description: string;
  url: string;
  sharingMessage: string;
  creatorUid: string;
  creatorName?: string;
  creatorPhoto?: string;
  type: PollType;
  options: PollOption[];
  /** Cover image shown on the poll page and in share cards. */
  imageUrl?: string;
  requireSignIn: boolean;
  maxChoices: number;
  resultsVisibility: ResultsVisibility;
  /** Epoch ms, or null for polls that never close. */
  endsAt: number | null;
  /** Set when the creator closes the poll early. */
  closed: boolean;
  /** The creator turned comments off (existing comments stay visible). */
  commentsOff: boolean;
  category: string;
  tags: string[];
  /** Accent colour used on the poll page and share images. */
  accent: string;
  /** Number of people who voted (differs from the vote sum for multiple-choice polls). */
  totalVoters: number;
  voters: string[];
  createdAt: number;
  /** Moderation result: 'hidden' when the poll broke the guidelines ('' until checked). */
  mod?: '' | 'ok' | 'hidden';
  /** Shown to the creator when the poll was hidden. */
  modReason?: string;
}

export type NewPoll = Omit<Poll, 'id' | 'voters' | 'totalVoters' | 'createdAt' | 'closed' | 'mod' | 'modReason'>;

export const CATEGORIES = [
  'Politics',
  'Elections',
  'Cricket',
  'Sports',
  'Entertainment',
  'Bollywood',
  'Business',
  'Stock Market',
  'Technology',
  'Food',
  'Travel',
  'Lifestyle',
  'Education',
  'Fun',
  'Other',
] as const;

export const ACCENTS = ['#FF9933', '#138808', '#3B82F6', '#A855F7', '#EC4899', '#EAB308', '#14B8A6', '#F43F5E'];

export const POLL_TYPE_LABELS: Record<PollType, string> = {
  single: 'Single choice',
  multiple: 'Multiple choice',
  image: 'Image poll',
  versus: 'This or That',
};

export const categorySlug = (c: string) => c.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const categoryFromSlug = (slug: string) => CATEGORIES.find((c) => categorySlug(c) === slug);

/** Short SEO intros for category landing pages. */
export const CATEGORY_INTROS: Partial<Record<string, string>> = {
  Politics: 'Vote in the latest Indian politics polls — parties, leaders, policies and the issues shaping the nation. See live public opinion from across India.',
  Elections: 'Lok Sabha, Vidhan Sabha and local election opinion polls. Predict winners, compare parties and see live results from voters across India.',
  Cricket: 'Cricket polls for every fan — Team India selections, IPL predictions, the greatest players and match-day debates, with live results.',
  Sports: 'Sports polls covering cricket, football, kabaddi, the Olympics and more. Vote and see what India thinks, live.',
  Entertainment: 'Polls on movies, OTT shows, music and celebrities. Vote for your favourites and see live results.',
  Bollywood: 'Bollywood polls — best films, actors, songs and box-office predictions. Cast your vote and compare with India.',
  Business: 'Business and economy polls about Indian companies, startups, budgets and jobs, with live results.',
  'Stock Market': 'Stock market prediction polls — Sensex, Nifty, IPOs and sectors. See what investors across India expect, live.',
  Technology: 'Tech polls on smartphones, AI, apps and gadgets. Vote and see live results from tech fans in India.',
  Food: 'Food polls — biryani vs. pulao, best street food cities and regional favourites. Vote with your taste buds!',
  Travel: 'Travel polls on the best destinations in India and abroad. Vote and plan your next trip with the crowd.',
  Lifestyle: 'Lifestyle polls on fashion, health, relationships and everyday choices. See what India prefers.',
  Education: 'Education polls on exams, colleges, careers and learning in India, with live results.',
  Fun: 'Fun polls, This-or-That battles and light-hearted debates. Pick a side and share with friends.',
};
