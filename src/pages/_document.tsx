import { Html, Head, Main, NextScript } from 'next/document';
import { SITE_URL } from '../lib/pollUtils';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta name="theme-color" content="#0B0F1A" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/logo.png" />
        {/* Site-wide defaults; poll pages override these with live share cards. */}
        <meta property="og:site_name" content="Indian Votes" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content={`${SITE_URL}/logo.png`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={`${SITE_URL}/logo.png`} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
