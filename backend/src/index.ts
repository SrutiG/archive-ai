import 'dotenv/config';
import { app } from './app';
import { initializeSchema } from './database';
import { startListingSearches } from './services/listingSearchSchedule';
import { startCopyingShopPhotos } from './services/shopPhotoCopies';
import { createPhotoBucket, isSupabaseConfigured } from './supabaseStorage';
import { startErrorReports } from './shared/errorReports';
import { log } from './shared/log';

startErrorReports();

const PORT = process.env.PORT || 3001;

const IPV6_HELP =
  'Render cannot reach PostgreSQL over IPv6. Set DATABASE_URL to the IPv4 or pooler connection string ' +
  'from Supabase (Settings, Database).';

// The server starts even if this fails. The health check then reports it, and tries again.
initializeSchema().catch(error => {
  log.error('Failed to initialize the database schema', error);
  if (error instanceof Error && error.message.includes('ENETUNREACH')) {
    log.error(IPV6_HELP);
  }
});

if (isSupabaseConfigured()) {
  createPhotoBucket().catch(error => {
    log.error('Failed to create the private photo bucket, so new photos cannot be saved', error);
  });
}

startListingSearches();
startCopyingShopPhotos();

app.listen(PORT, () => {
  const isSet = (name: string) => `${name}=${process.env[name] ? 'set' : 'missing'}`;
  const settings = ['DATABASE_URL', 'OPENAI_API_KEY', 'PEXELS_API_KEY', 'SERPAPI_KEY', 'ETSY_API_KEY', 'SENTRY_DSN'];
  log.info(`Server running on port ${PORT} (${settings.map(isSet).join(', ')})`);
});
