import { useEffect, useCallback, useState } from "react";
import { useRoundApi } from "./use-round-api";
import { useVoteApi } from "./use-vote-api";
import { useApi } from "./use-api";

interface PhaseTransitionProps {
  round: any;
  game: any;
  players: any[];
  currentPlayer: any;
  gameId: string;
  onPhaseChange?: (newPhase: string) => void;
}

/**
 * Hook to handle automatic phase transitions
 * - Social → Voting: when timer expires (after roundDurationMinutes)
 * - Voting → Results: when all in-game players have voted OR timer expires
 */
export function usePhaseTransition({
  round,
  game,
  players,
  currentPlayer,
  gameId,
  onPhaseChange,
}: PhaseTransitionProps) {
  const { updateRoundState } = useRoundApi();
  const { getVotes } = useVoteApi();
  const { patch } = useApi();
  const [isTransitioning, setIsTransitioning] = useState(false);

  const activePlayers = players.filter((p) => p.status === "in");
  const isHost = currentPlayer?.name === "Host";

  // Get current votes data for checking if all players have voted
  const votesQuery = getVotes(gameId, round?.id);

  // Check if we should transition from social to voting
  const checkSocialToVoting = useCallback(async () => {
    if (!round || round.state !== "social" || !round.startAt || isTransitioning)
      return;
    if (!isHost) return; // Only host can trigger transitions

    const startTime = new Date(round.startAt).getTime();

    // Check if test mode is enabled (10 second rounds)
    const isTestMode = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("testMode") === "true";
    const durationMinutes = isTestMode ? 0.167 : (game?.configJson?.roundDurationMinutes || 15); // 0.167 min = 10 seconds

    const duration = durationMinutes * 60 * 1000;
    const endTime = startTime + duration;
    const now = new Date().getTime();

    // If timer has expired, transition to voting
    if (now >= endTime) {
      setIsTransitioning(true);
      try {
        await updateRoundState.mutateAsync({
          gameId,
          roundId: round.id,
          state: "voting",
        });
        onPhaseChange?.("voting");
      } catch (error) {
        console.error("Failed to transition to voting phase:", error);
      } finally {
        setIsTransitioning(false);
      }
    }
  }, [
    round,
    game,
    isHost,
    gameId,
    updateRoundState,
    isTransitioning,
    onPhaseChange,
  ]);

  // Check if we should finalize voting
  const checkVotingFinalization = useCallback(async () => {
    if (!round || round.state !== "voting" || !isHost || isTransitioning)
      return;
    if (!votesQuery.data) return; // Wait for votes to load

    const uniqueVoters = new Set(votesQuery.data.map((v: any) => v.voterId));
    const votedCount = uniqueVoters.size;
    const expectedVotes = activePlayers.length;

    // Check if voting timer has expired (1 minute voting duration)
    const votingStartTime = new Date(round.updatedAt || round.startAt).getTime();
    const votingDurationMs = 60 * 1000; // 1 minute
    const now = new Date().getTime();
    const votingExpired = now >= votingStartTime + votingDurationMs;

    // Finalize if all players have voted OR voting timer expired
    if (votedCount >= expectedVotes || votingExpired) {
      setIsTransitioning(true);
      try {
        // Auto-finalize voting using proper API
        await patch(
          `/games/${gameId}/rounds/${round.id}/finalize`,
          {}
        );

        onPhaseChange?.("results");
      } catch (error) {
        console.error("Failed to finalize voting:", error);
      } finally {
        setIsTransitioning(false);
      }
    }
  }, [
    round,
    isHost,
    gameId,
    votesQuery.data,
    activePlayers,
    isTransitioning,
    onPhaseChange,
    patch,
  ]);

  // Check for social → voting transition every second
  useEffect(() => {
    if (!round || round.state !== "social") return;

    const interval = setInterval(checkSocialToVoting, 1000);
    return () => clearInterval(interval);
  }, [round, checkSocialToVoting]);

  // Check for voting finalization every 2 seconds
  useEffect(() => {
    if (!round || round.state !== "voting" || !isHost) return;

    const interval = setInterval(checkVotingFinalization, 2000);
    return () => clearInterval(interval);
  }, [round, isHost, checkVotingFinalization]);
}
