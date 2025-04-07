'use client';

export default function JsonLd() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Learnindoo',
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD'
    },
    description: 'Transform your study experience with Learnindoo, featuring advanced note-taking methods, study routines, pomodoro timers, flashcards, and active recall techniques.',
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.8',
      ratingCount: '150'
    },
    featureList: [
      'Advanced Note Taking',
      'Study Routines',
      'Pomodoro Timer',
      'Flashcards',
      'Active Recall',
      'AI Study Assistant',
      'Mind Maps',
      'Collaborative Study'
    ],
    screenshot: [
      {
        '@type': 'ImageObject',
        url: 'https://learnindoo.com/og-image.png',
        caption: 'Learnindoo Dashboard'
      }
    ],
    author: {
      '@type': 'Organization',
      name: 'Learnindoo',
      url: 'https://learnindoo.com'
    },
    publisher: {
      '@type': 'Organization',
      name: 'Learnindoo',
      logo: {
        '@type': 'ImageObject',
        url: 'https://learnindoo.com/icons/web-app-manifest-512x512.png'
      }
    }
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
} 