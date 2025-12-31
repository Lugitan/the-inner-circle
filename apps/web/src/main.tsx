import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import React from "react";
import ReactDOM from "react-dom/client";
import { router } from "./router";
import "./styles/index.css";

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			retry: (failureCount, error: any) => {
				// Don't retry if it's a 4xx error (client error like 401, 403, 404)
				if (
					error?.message?.includes("401") ||
					error?.message?.includes("403") ||
					error?.message?.includes("404")
				) {
					return false;
				}
				// Retry up to 3 times for network errors or 5xx errors
				return failureCount < 3;
			},
			retryDelay: (attemptIndex) =>
				Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff
			staleTime: 10 * 1000, // Data is fresh for 10 seconds
			gcTime: 5 * 60 * 1000, // Garbage collect after 5 minutes
		},
	},
});

ReactDOM.createRoot(document.getElementById("root")!).render(
	<React.StrictMode>
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>
	</React.StrictMode>,
);
