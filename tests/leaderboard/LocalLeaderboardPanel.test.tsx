/** @license SPDX-License-Identifier: Apache-2.0 */
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LocalLeaderboard } from '../../src/leaderboard/LocalLeaderboard';
import { LocalLeaderboardPanel } from '../../components/UI/HUD/LocalLeaderboardPanel';
import type { LeaderboardEntry } from '../../src/leaderboard/interfaces';

const makeEntry = (playerName: string, score: number, distance: number): LeaderboardEntry => ({
    playerName,
    score,
    distance,
    achievedAt: new Date(Date.UTC(2026, 0, score)).toISOString(),
    characterType: 'default',
});

describe('LocalLeaderboardPanel', () => {
    beforeEach(() => localStorage.clear());

    it('shows a clear empty state when no runs have been saved', () => {
        render(<LocalLeaderboardPanel />);

        expect(screen.getByRole('region', { name: 'Три найкращі результати' })).toBeInTheDocument();
        expect(screen.getByText('Поки немає збережених результатів.')).toBeInTheDocument();
    });

    it('renders only the three highest-scoring runs in leaderboard order', () => {
        const leaderboard = new LocalLeaderboard();
        leaderboard.addEntry(makeEntry('Гравець 1', 900, 120));
        leaderboard.addEntry(makeEntry('Гравець 2', 700, 95));
        leaderboard.addEntry(makeEntry('Гравець 3', 800, 110));
        leaderboard.addEntry(makeEntry('Гравець 4', 600, 80));

        render(<LocalLeaderboardPanel />);

        const rows = screen.getByRole('list').querySelectorAll('li');
        expect(rows).toHaveLength(3);
        expect(rows[0]).toHaveTextContent('Гравець 1');
        expect(rows[0]).toHaveTextContent('900');
        expect(rows[0]).toHaveTextContent('120 м');
        expect(rows[1]).toHaveTextContent('Гравець 3');
        expect(rows[2]).toHaveTextContent('Гравець 2');
        expect(screen.queryByText('Гравець 4')).not.toBeInTheDocument();
    });

    it('refreshes after a run is recorded in the same tab', () => {
        render(<LocalLeaderboardPanel />);
        expect(screen.getByText('Поки немає збережених результатів.')).toBeInTheDocument();

        new LocalLeaderboard().addEntry(makeEntry('Новий результат', 1250, 340));
        fireEvent(window, new Event('tolove:leaderboard-updated'));

        expect(screen.getByText('Новий результат')).toBeInTheDocument();
        expect(screen.queryByText('Поки немає збережених результатів.')).not.toBeInTheDocument();
    });

    it('refreshes when another tab changes local storage', () => {
        render(<LocalLeaderboardPanel />);

        new LocalLeaderboard().addEntry(makeEntry('Інша вкладка', 1500, 420));
        fireEvent(window, new Event('storage'));

        expect(screen.getByText('Інша вкладка')).toBeInTheDocument();
    });
});
