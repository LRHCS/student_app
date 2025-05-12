# Quizlet Import Feature

This feature allows users to import flashcards from Quizlet sets directly into the application.

## How It Works

1. The user pastes a Quizlet URL into the input field in the Flashcards tab.
2. The application uses Puppeteer and Browserless.io to scrape the flashcard content from the Quizlet set.
3. The flashcards are imported into the application's database.

## Setup Requirements

### 1. Browserless.io API Key

You need to sign up for a Browserless.io account to get an API key:

1. Go to [Browserless.io](https://www.browserless.io/) and create an account
2. Get your API key from your dashboard
3. Add the API key to your environment variables:

```
BROWSERLESS_API_KEY=your_api_key_here
```

For local development, add this to your `.env.local` file.
For production, add it to your hosting platform's environment variables.

### 2. Dependencies

The feature requires Puppeteer, which is already included in the project dependencies.

## Usage Limits

Be aware that Browserless.io has usage limits based on your plan. Monitor your usage to avoid exceeding these limits.

## Troubleshooting

If the import feature is not working:

1. Check that your Browserless API key is correctly set in the environment variables
2. Verify that the Quizlet URL format is valid and publicly accessible
3. Check the server logs for any errors during the scraping process
4. Make sure Quizlet hasn't changed their HTML structure, which would break the selectors

## Legal Considerations

Please ensure that your use of this feature complies with Quizlet's terms of service. This feature is intended for users to import their own Quizlet sets or publicly available sets for personal educational use. 