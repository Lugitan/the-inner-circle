import {
	createRoute,
	createRootRouteWithContext,
	Router,
} from "@tanstack/react-router";
import { QueryClient } from "@tanstack/react-query";
import { RootLayout } from "./layouts/root-layout";
import { LobbyPage } from "./pages/lobby";
import { CreateGamePage } from "./pages/create-game";
import { GamePage } from "./pages/game";
import { RoundPage } from "./pages/round";
import { AdminPage } from "./pages/admin";
import { EndgamePage } from "./pages/endgame";
import { DashboardPage } from "./pages/dashboard";

interface RouterContext {
	queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
	component: RootLayout,
});

const lobbyRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/",
	component: LobbyPage,
});

const createGameRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/create-game",
	component: CreateGamePage,
});

const gameRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/game/$gameId",
	component: GamePage,
});

const roundRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/game/$gameId/round/$roundId",
	component: RoundPage,
});

const adminRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/admin/$gameId",
	component: AdminPage,
});

const endgameRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/game/$gameId/endgame",
	component: EndgamePage,
});

const dashboardRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/dashboard",
	component: DashboardPage,
});

const routeTree = rootRoute.addChildren([
	lobbyRoute,
	createGameRoute,
	dashboardRoute,
	gameRoute,
	roundRoute,
	adminRoute,
	endgameRoute,
]);

const queryClient = new QueryClient();

export const router = new Router({ routeTree, context: { queryClient } });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}
