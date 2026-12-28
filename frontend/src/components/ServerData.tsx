import React, { useState } from 'react';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { reportFailure } from '../utils/errorReports';

const createClient = () =>
  new QueryClient({
    queryCache: new QueryCache({
      // The rest of a key can hold what the user typed
      onError: (error, query) => reportFailure(`Could not load ${query.queryKey[0]}`, error),
    }),
    defaultOptions: {
      queries: {
        // The pages say what failed and offer "Try again"
        retry: false,
        // A form may be open, and new photo links would make the browser download every photo again
        refetchOnWindowFocus: false,
      },
    },
  });

/** Keeps what the server sent, so that going back to a page is instant. Give each user their own, with a `key`. */
const ServerData: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [client] = useState(createClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

export default ServerData;
