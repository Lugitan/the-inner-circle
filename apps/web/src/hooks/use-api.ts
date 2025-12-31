const API_URL = (import.meta.env as Record<string, unknown>).VITE_API_URL as string || "http://127.0.0.1:3001";

export function useApi() {
	const request = async <T>(
		method: string,
		path: string,
		body?: unknown,
	): Promise<T> => {
		const response = await fetch(`${API_URL}${path}`, {
			method,
			headers: {
				"Content-Type": "application/json",
			},
			body: body ? JSON.stringify(body) : undefined,
			credentials: "include",
		});

		if (!response.ok) {
			const error = (await response.json()) as Record<string, unknown>;
			throw new Error((error.error as Record<string, unknown>)?.message as string || "API Error");
		}

		return response.json() as Promise<T>;
	};

	return {
		get: <T>(path: string) => request<T>("GET", path),
		post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
		patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
		put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
		delete: <T>(path: string) => request<T>("DELETE", path),
		fetchApi: (path: string, options?: RequestInit) => fetch(`${API_URL}${path}`, { ...options, credentials: "include" }),
	};
}
