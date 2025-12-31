import { Outlet, Link, useLocation } from "@tanstack/react-router";
import { useSessionRestore } from "@/hooks/use-session-restore";
import { useGameStore } from "@/stores/game-store";

export function RootLayout() {
	useSessionRestore();
	const location = useLocation();
	const { currentGame } = useGameStore();

	const isActive = (path: string) => location.pathname === path;
	const isInGame = location.pathname.startsWith("/game/");

	return (
		<div className="flex h-full flex-col">
			<header className="border-b border-slate-200 bg-white px-4 py-3">
				<div className="flex items-center justify-between">
					<Link to="/" className="text-2xl font-bold text-slate-900 hover:text-slate-700">
						The Inner Circle
					</Link>
					<nav className="flex gap-2 items-center">
						<Link
							to="/"
							className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
								isActive("/")
									? "bg-slate-100 text-slate-900"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							Home
						</Link>
						<Link
							to="/create-game"
							className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
								isActive("/create-game")
									? "bg-slate-100 text-slate-900"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							Create
						</Link>
						<Link
							to="/dashboard"
							className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
								isActive("/dashboard")
									? "bg-slate-100 text-slate-900"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							Dashboard
						</Link>
						{currentGame && !isInGame && (
							<Link
								to={`/game/${currentGame.id}`}
								className="px-3 py-2 rounded-md text-sm font-medium bg-green-600 text-white hover:bg-green-700 transition-colors ml-2"
							>
								Back to Game
							</Link>
						)}
					</nav>
				</div>
			</header>
			<main className="flex-1 overflow-auto">
				<Outlet />
			</main>
		</div>
	);
}
