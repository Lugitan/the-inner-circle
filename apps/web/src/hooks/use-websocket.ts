import { useEffect, useRef, useCallback } from "react";

export interface WebSocketMessage {
	type: string;
	gameId?: string;
	playerId?: string;
	roundId?: string;
	payload?: Record<string, any>;
	timestamp?: string;
	error?: { code: string; message: string };
}

export interface UseWebSocketOptions {
	onMessage?: (message: WebSocketMessage) => void;
	onError?: (error: Event) => void;
	onClose?: () => void;
	onOpen?: () => void;
}

export const useWebSocket = (
	gameId: string | undefined,
	options: UseWebSocketOptions = {},
) => {
	const wsRef = useRef<WebSocket | null>(null);
	const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
	const reconnectAttemptsRef = useRef(0);
	const maxReconnectAttempts = 15; // Much more resilient - allows 15 reconnection attempts

	const { onMessage, onError, onClose, onOpen } = options;

	const connect = useCallback(() => {
		if (!gameId) return;

		try {
			// Use the same API host as configured in VITE_API_URL
			const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:3001";
			const apiHost = new URL(apiUrl).host;
			const protocol = apiUrl.startsWith("https") ? "wss:" : "ws:";
			const wsUrl = `${protocol}//${apiHost}/ws/${gameId}`;

			const ws = new WebSocket(wsUrl);

			ws.onopen = () => {
				console.log("WebSocket connected", gameId);
				reconnectAttemptsRef.current = 0;
				onOpen?.();
			};

			ws.onmessage = (event) => {
				try {
					const message = JSON.parse(event.data) as WebSocketMessage;
					// Log errors from server
					if (message.error) {
						console.error(
							`[WebSocket] Server error: ${message.error.code} - ${message.error.message}`,
						);
					}
					onMessage?.(message);
				} catch (error) {
					console.error("Failed to parse WebSocket message:", error);
				}
			};

			ws.onerror = (event) => {
				console.error("WebSocket error:", event);
				onError?.(event);
			};

			ws.onclose = () => {
				console.log("WebSocket disconnected");
				onClose?.();

				// Attempt to reconnect with exponential backoff + jitter
				if (reconnectAttemptsRef.current < maxReconnectAttempts) {
					reconnectAttemptsRef.current++;
					// Exponential backoff: 1s, 2s, 4s, 8s, 16s, max 60s
					const baseDelay = Math.min(
						1000 * 2 ** reconnectAttemptsRef.current,
						60000,
					);
					// Add jitter (±20%) to avoid thundering herd
					const jitter = baseDelay * 0.2 * (Math.random() * 2 - 1);
					const delay = Math.max(1000, baseDelay + jitter);
					console.log(
						`Reconnecting in ${Math.round(delay)}ms (attempt ${reconnectAttemptsRef.current}/${maxReconnectAttempts})`,
					);
					reconnectTimeoutRef.current = setTimeout(connect, delay);
				} else {
					console.error(
						`WebSocket reconnection failed after ${maxReconnectAttempts} attempts`,
					);
				}
			};

			wsRef.current = ws;
		} catch (error) {
			console.error("Failed to establish WebSocket connection:", error);
			onError?.(error as Event);
		}
	}, [gameId, onMessage, onError, onClose, onOpen]);

	const disconnect = useCallback(() => {
		if (reconnectTimeoutRef.current) {
			clearTimeout(reconnectTimeoutRef.current);
		}
		if (wsRef.current) {
			wsRef.current.close();
			wsRef.current = null;
		}
	}, []);

	const send = useCallback((message: WebSocketMessage) => {
		if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
			wsRef.current.send(JSON.stringify(message));
		} else {
			console.warn("WebSocket is not connected");
		}
	}, []);

	useEffect(() => {
		if (gameId) {
			connect();
		}

		return () => {
			disconnect();
		};
	}, [gameId, connect, disconnect]);

	return {
		isConnected: wsRef.current?.readyState === WebSocket.OPEN,
		send,
		disconnect,
	};
};
