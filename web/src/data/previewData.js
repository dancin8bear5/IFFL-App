// previewData — sample league data for the dev-only ?preview=1 mode.
// Never loaded in production: the import site is guarded by import.meta.env.DEV.
// Shapes match the Firestore documents exactly so views render identically.

export const previewPlayers = [
  { id: 'p1',  teamName: 'Jared',  position: 'QB', name: 'Patrick Mahomes',     prices: { 2026: 85, 2027: 102, 2028: 120 }, originalPrice: 40, purchaseYear: 2022, contractYearsRemaining: 2, playerPool: 'Auction', tradeHistory: [], isActive: true, acquiredSeason: 2022, nflTeam: 'Kansas City Chiefs' },
  { id: 'p2',  teamName: 'Jared',  position: 'RB', name: 'Christian McCaffrey', prices: { 2026: 72, 2027: 88, 2028: 104 }, originalPrice: 55, purchaseYear: 2023, contractYearsRemaining: 1, playerPool: 'Auction', tradeHistory: ['via Cantone'], isActive: true, acquiredSeason: 2023, nflTeam: 'San Francisco 49ers' },
  { id: 'p3',  teamName: 'Jared',  position: 'WR', name: "Ja'Marr Chase",       prices: { 2026: 64, 2027: 78, 2028: 92 },  originalPrice: 22, purchaseYear: 2021, contractYearsRemaining: 3, playerPool: 'Rookie Draft', rookieRound: 1, rookieDraftYear: 2021, tradeHistory: [], isActive: true, acquiredSeason: 2021, nflTeam: 'Cincinnati Bengals' },
  { id: 'p4',  teamName: 'Jared',  position: 'TE', name: 'Travis Kelce',        prices: { 2026: 48, 2027: 58, 2028: 68 },  originalPrice: 30, purchaseYear: 2020, contractYearsRemaining: 1, playerPool: 'Auction', tradeHistory: ['via Ryan'], isActive: true, acquiredSeason: 2020, nflTeam: 'Kansas City Chiefs' },
  { id: 'p5',  teamName: 'Jared',  position: 'QB', name: 'Jordan Love',         prices: { 2026: 14, 2027: 20, 2028: 28 },  originalPrice: 8,  purchaseYear: 2023, contractYearsRemaining: 2, playerPool: 'Free Agent', tradeHistory: [], isActive: true, acquiredSeason: 2023, nflTeam: 'Green Bay Packers' },
  { id: 'p6',  teamName: 'Bill',   position: 'WR', name: 'Justin Jefferson',    prices: { 2026: 88, 2027: 104, 2028: 122 }, originalPrice: 45, purchaseYear: 2022, contractYearsRemaining: 3, playerPool: 'Auction', tradeHistory: [], isActive: true, acquiredSeason: 2022, nflTeam: 'Minnesota Vikings' },
  { id: 'p7',  teamName: 'Bill',   position: 'WR', name: 'CeeDee Lamb',         prices: { 2026: 76, 2027: 92, 2028: 108 }, originalPrice: 38, purchaseYear: 2022, contractYearsRemaining: 2, playerPool: 'Auction', tradeHistory: [], isActive: true, acquiredSeason: 2022, nflTeam: 'Dallas Cowboys' },
  { id: 'p8',  teamName: 'Ryan',   position: 'QB', name: 'Josh Allen',          prices: { 2026: 82, 2027: 96, 2028: 112 }, originalPrice: 50, purchaseYear: 2021, contractYearsRemaining: 2, playerPool: 'Auction', tradeHistory: [], isActive: true, acquiredSeason: 2021, nflTeam: 'Buffalo Bills' },
  { id: 'p9',  teamName: 'Ryan',   position: 'RB', name: 'Saquon Barkley',      prices: { 2026: 68, 2027: 80, 2028: 92 },  originalPrice: 42, purchaseYear: 2024, contractYearsRemaining: 2, playerPool: 'Auction', tradeHistory: [], isActive: true, acquiredSeason: 2024, nflTeam: 'Philadelphia Eagles' },
  { id: 'p10', teamName: 'Abad',   position: 'WR', name: 'Tyreek Hill',         prices: { 2026: 70, 2027: 82, 2028: 94 },  originalPrice: 48, purchaseYear: 2023, contractYearsRemaining: 1, playerPool: 'Auction', tradeHistory: ['via Foley'], isActive: true, acquiredSeason: 2023, nflTeam: 'Miami Dolphins' },
  { id: 'p11', teamName: 'Wayne',  position: 'RB', name: 'Bijan Robinson',      prices: { 2026: 66, 2027: 78, 2028: 90 },  originalPrice: 25, purchaseYear: 2023, contractYearsRemaining: 3, playerPool: 'Rookie Draft', rookieRound: 1, rookieDraftYear: 2023, tradeHistory: [], isActive: true, acquiredSeason: 2023, nflTeam: 'Atlanta Falcons' },
  { id: 'p12', teamName: 'Foley',  position: 'WR', name: 'Stefon Diggs',        prices: { 2026: 18, 2027: 24, 2028: 30 },  originalPrice: 35, purchaseYear: 2021, contractYearsRemaining: 1, playerPool: 'Auction', tradeHistory: [], isActive: true, acquiredSeason: 2021, nflTeam: 'New England Patriots' },
  // Dropped-player lifecycle samples: one on the clock, one cleared
  { id: 'p13', teamName: 'Dugan',  position: 'RB', name: 'Javonte Williams',    prices: { 2026: 24, 2027: 34, 2028: 49 },  originalPrice: 14, purchaseYear: 2024, contractYearsRemaining: 1, playerPool: 'Auction', tradeHistory: [], isActive: true, acquiredSeason: 2024, nflTeam: 'Dallas Cowboys', salaryStatus: 'dropped_pending', auctionsCleared: 1, droppedByTeam: 'Dugan' },
  { id: 'p14', teamName: 'Wayne',  position: 'WR', name: 'DeAndre Hopkins',     prices: { 2026: 2, 2027: 7, 2028: 17 },   originalPrice: 30, purchaseYear: 2022, contractYearsRemaining: 0, playerPool: 'Auction', tradeHistory: [], isActive: true, acquiredSeason: 2022, nflTeam: 'Baltimore Ravens', salaryStatus: 'cleared', auctionsCleared: 2, droppedByTeam: 'Wayne' },
]

export const previewPicks = [
  { id: 'dp1', season: 2027, round: 1, slot: null, currentTeamName: 'Jared', originalTeamName: 'Cantone', prices: { 2026: 8, 2027: 8 }, tradeHistory: ['via Cantone'], status: 'available' },
  { id: 'dp2', season: 2027, round: 2, slot: null, currentTeamName: 'Jared', originalTeamName: 'Jared',   prices: { 2026: 2, 2027: 2 }, tradeHistory: [], status: 'available' },
  { id: 'dp3', season: 2027, round: 1, slot: null, currentTeamName: 'Foley', originalTeamName: 'Foley',   prices: { 2026: 8, 2027: 8 }, tradeHistory: [], status: 'available' },
]

// BOOM/DOOM verdicts. t2 (Bill <-> Cantone) is pre-loaded so the revealed
// split renders in preview; t1 is left unjudged so the vote buttons do too.
// Preview signs in as Jared, who is IN t1 — so t1 shows the "you were in
// this one" state, and t3 (Jared <-> Foley) exercises it as well.
export const previewTradeVotes = [
  { id: 't2_u1', tradeId: 't2', uid: 'u1', votedFor: 'Cantone', season: 2026, voterTeam: 'Wayne' },
  { id: 't2_u2', tradeId: 't2', uid: 'u2', votedFor: 'Cantone', season: 2026, voterTeam: 'Faybik' },
  { id: 't2_u3', tradeId: 't2', uid: 'u3', votedFor: 'Cantone', season: 2026, voterTeam: 'Dugan' },
  { id: 't2_u4', tradeId: 't2', uid: 'u4', votedFor: 'Bill', season: 2026, voterTeam: 'Jason' },
  { id: 't2_u5', tradeId: 't2', uid: 'u5', votedFor: 'Bill', season: 2026, voterTeam: 'Abad' },
  { id: 't2_u6', tradeId: 't2', uid: 'u6', votedFor: 'Cantone', season: 2026, voterTeam: 'Ryan' },
  { id: 't2_u7', tradeId: 't2', uid: 'u7', votedFor: 'Cantone', season: 2026, voterTeam: 'A. Zurek' },
]

export const previewTrades = [
  {
    id: 't1', season: 2026, date: new Date(2026, 7, 1), status: 'completed',
    proposingTeamName: 'Jared', receivingTeamName: 'Ryan',
    assetsFromProposer: [{ assetType: 'player', assetId: 'x1', displayName: 'Davante Adams', teamName: 'Jared' }, { assetType: 'draftPick', assetId: 'x2', displayName: '2026 Round 2', teamName: 'Jared' }],
    assetsFromReceiver: [{ assetType: 'player', assetId: 'p4', displayName: 'Travis Kelce', teamName: 'Ryan' }],
    isHistorical: false,
  },
  {
    id: 't2', season: 2026, date: new Date(2026, 6, 24), status: 'completed',
    proposingTeamName: 'Bill', receivingTeamName: 'Cantone',
    assetsFromProposer: [{ assetType: 'player', assetId: 'x3', displayName: 'CeeDee Lamb', teamName: 'Bill' }],
    assetsFromReceiver: [{ assetType: 'player', assetId: 'x4', displayName: 'Justin Jefferson', teamName: 'Cantone' }, { assetType: 'draftPick', assetId: 'x5', displayName: '2027 Round 1', teamName: 'Cantone' }],
    isHistorical: false,
  },
  {
    id: 't3', season: 2026, date: new Date(2026, 7, 10), status: 'proposed',
    proposingTeamName: 'Jared', receivingTeamName: 'Foley',
    assetsFromProposer: [{ assetType: 'player', assetId: 'p5', displayName: 'Jordan Love', teamName: 'Jared' }],
    assetsFromReceiver: [{ assetType: 'draftPick', assetId: 'dp3', displayName: '2027 Round 1', teamName: 'Foley' }],
    isHistorical: false,
  },
  // Incoming offer TO Jared — exercises the offer banner, accept/counter flow,
  // and the mixed player+pick ESPN checklist
  {
    id: 't4', season: 2026, date: new Date(2026, 7, 12), status: 'proposed',
    proposingTeamName: 'Bill', receivingTeamName: 'Jared',
    assetsFromProposer: [{ assetType: 'player', assetId: 'p6', displayName: 'Justin Jefferson', teamName: 'Bill' }],
    assetsFromReceiver: [
      { assetType: 'player', assetId: 'p1', displayName: 'Patrick Mahomes', teamName: 'Jared' },
      { assetType: 'draftPick', assetId: 'dp2', displayName: '2027 Round 2', teamName: 'Jared' },
    ],
    notes: 'Jefferson for Mahomes plus your 2027 2nd. He wants out of Minny anyway.',
    isHistorical: false,
  },
]

export const previewMessages = [
  { id: 'm1', content: 'Auction draft is Aug 22 — get your keepers locked in by the 15th!', timestamp: new Date(2026, 7, 8) },
  { id: 'm2', content: 'Reminder: trade deadline is Nov 4 this year.', timestamp: new Date(2026, 7, 2) },
]

// FMK signals that produce a real mutual match: Jared↔Bill (Kelce $48 vs — no;
// use Chase $64 vs Lamb $76? diff 15.8% > 10%... use Jefferson 88 vs Mahomes 85: 3.4% ✓)
export const previewFMK = [
  { id: 'u1_Bill-Justin Jefferson', userId: 'u1', teamName: 'Jared', assetId: 'Bill-Justin Jefferson', assetName: 'Justin Jefferson', assetOwnerTeam: 'Bill', signal: 'marry' },
  { id: 'u2_Jared-Patrick Mahomes', userId: 'u2', teamName: 'Bill', assetId: 'Jared-Patrick Mahomes', assetName: 'Patrick Mahomes', assetOwnerTeam: 'Jared', signal: 'fuck' },
  { id: 'u3_Jared-Travis Kelce', userId: 'u3', teamName: 'Ryan', assetId: 'Jared-Travis Kelce', assetName: 'Travis Kelce', assetOwnerTeam: 'Jared', signal: 'fuck' },
  { id: 'u1_Ryan-Saquon Barkley', userId: 'u1', teamName: 'Jared', assetId: 'Ryan-Saquon Barkley', assetName: 'Saquon Barkley', assetOwnerTeam: 'Ryan', signal: 'fuck' },
]

export const previewHistory = [
  { id: '2025', season: 2025, champion: 'Bill', runnerUp: 'Jared', standings: [
    { teamName: 'Bill', place: 1, record: '11-3', pointsFor: 1893.4 },
    { teamName: 'Jared', place: 2, record: '10-4', pointsFor: 1847.2 },
    { teamName: 'Ryan', place: 3, record: '9-5', pointsFor: 1756.8 },
    { teamName: 'Abad', place: 4, record: '8-6', pointsFor: 1711.5 },
    { teamName: 'Wayne', place: 5, record: '7-7', pointsFor: 1654.3 },
    { teamName: 'Cantone', place: 6, record: '7-7', pointsFor: 1632.9 },
    { teamName: 'Faybik', place: 7, record: '6-8', pointsFor: 1598.1 },
    { teamName: 'M. Zurek', place: 8, record: '6-8', pointsFor: 1571.6 },
    { teamName: 'Foley', place: 9, record: '5-9', pointsFor: 1542.7 },
    { teamName: 'Dugan', place: 10, record: '5-9', pointsFor: 1478.4 },
    { teamName: 'Jason', place: 11, record: '4-10', pointsFor: 1421.9 },
    { teamName: 'A. Zurek', place: 12, record: '3-11', pointsFor: 1354.2 },
  ], notableTrades: ['Jared sends Kelce + 2026 R1 to Ryan for Josh Allen'] },
  { id: '2024', season: 2024, champion: 'Bill', runnerUp: 'Abad', standings: [
    { teamName: 'Bill', place: 1, record: '12-2', pointsFor: 1912.0 },
    { teamName: 'Abad', place: 2, record: '9-5', pointsFor: 1788.3 },
    { teamName: 'Foley', place: 3, record: '8-6', pointsFor: 1701.2 },
  ], notableTrades: [] },
  { id: '2023', season: 2023, champion: 'Abad', runnerUp: 'Wayne', standings: [
    { teamName: 'Abad', place: 1, record: '10-4', pointsFor: 1834.7 },
    { teamName: 'Wayne', place: 2, record: '9-5', pointsFor: 1790.1 },
    { teamName: 'Jared', place: 3, record: '9-5', pointsFor: 1745.6 },
  ], notableTrades: ['Abad lands Tyreek Hill from Foley at the deadline'] },
  // 2008 shell — champion known; 'Klein' is a former member (tests the inactive toggle)
  { id: '2008', season: 2008, champion: 'M. Zurek', runnerUp: 'Klein', standings: [
    { teamName: 'M. Zurek', place: 1, record: '10-4', pointsFor: null },
    { teamName: 'Klein', place: 2, record: '9-5', pointsFor: null },
  ], notableTrades: [] },
]

export const previewRules = [
  {
    id: 'rule1', season: 2026, status: 'passed', decidedSeason: 2026,
    title: 'Cap floor of $150', category: 'Money',
    summary: 'Every roster must carry at least $150 in total salary at season start, so nobody tanks the auction.',
    changes: [{ rule: 'Roster cap floor', currentValue: 'none', newValue: '$150' }],
    proposedBy: 'Jared', proposedAt: new Date(2026, 5, 2),
    votes: { Jared: 'yes', Bill: 'yes', Ryan: 'yes', Abad: 'yes', Wayne: 'yes', Cantone: 'yes', Foley: 'yes', Dugan: 'no' },
  },
  {
    id: 'rule2', season: 2026, status: 'proposed',
    title: 'Ties broken by season points', category: 'Operations',
    summary: 'Standings ties break on total points for instead of head-to-head.',
    changes: [{ rule: 'Tiebreaker', currentValue: 'Head-to-head', newValue: 'Points For' }],
    proposedBy: 'Bill', proposedAt: new Date(2026, 7, 1),
    votes: { Bill: 'yes', Ryan: 'yes' },
  },
  {
    id: 'rule3', season: 2026, status: 'proposed',
    title: 'Two IR slots', category: 'Operations',
    summary: 'Expand from one IR slot to two so injuries do not wreck a season.',
    changes: [
      { rule: 'IR slots', currentValue: '1', newValue: '2' },
      { rule: 'Max roster size', currentValue: '19', newValue: '19 (+2 IR)' },
    ],
    proposedBy: 'Wayne', proposedAt: new Date(2026, 7, 9),
    votes: {},
  },
  {
    id: 'rule4', season: 2025, status: 'failed', decidedSeason: 2025,
    title: 'Ban Thursday pickups', category: 'Starters',
    summary: 'No waiver claims after Thursday kickoff.',
    changes: [{ rule: 'Waiver deadline', currentValue: 'Sunday 1pm', newValue: 'Thursday kickoff' }],
    proposedBy: 'Foley', proposedAt: new Date(2025, 8, 10),
    votes: { Foley: 'yes', Dugan: 'yes', Jason: 'yes' },
  },
]

// Game & player extremes sample (Trophy Room records)
export const previewRecords = [
  { id: 'r1', scope: 'game', label: 'Highest Single-Game Score', team: 'Bill', value: '212.4 pts', season: 2024, week: 8, tone: 'high', detail: 'vs Faybik' },
  { id: 'r2', scope: 'game', label: 'Lowest Single-Game Score', team: 'Foley', value: '41.2 pts', season: 2023, week: 11, tone: 'low' },
  { id: 'r3', scope: 'player', label: 'Best Player Game', team: 'Jared', player: 'Patrick Mahomes', value: '54.8 pts', season: 2024, week: 4, tone: 'high' },
  { id: 'r4', scope: 'player', label: 'Most Points Left on Bench (Week)', team: 'Dugan', player: 'Ja’Marr Chase', value: '43.1 pts benched', season: 2025, week: 7, tone: 'low' },
]

// Low Points Parlay sample — Week 3 open, locks Sunday, 3 teams in
export const previewParlayConfig = {
  season: 2026, week: 3, open: true,
  lockAt: new Date(Date.now() + 36 * 3600 * 1000), // ~a day and a half out
  lowScorer: 'Foley',
}
export const previewParlayEntries = [
  { id: 'pe1', season: 2026, week: 3, teamName: 'Bill', playerId: 'p6', playerName: 'Justin Jefferson', submittedAt: new Date() },
  { id: 'pe2', season: 2026, week: 3, teamName: 'Ryan', playerId: 'p9', playerName: 'Saquon Barkley', submittedAt: new Date() },
  { id: 'pe3', season: 2026, week: 3, teamName: 'Abad', playerId: 'p10', playerName: 'Tyreek Hill', submittedAt: new Date() },
]

// Transaction ledger sample — one of each event type
export const previewTransactions = [
  { id: 'tx1', type: 'trade', season: 2026, teamName: 'Jared', fromTeam: 'Abad', playerId: 'p10', playerName: 'Tyreek Hill', assetType: 'player', relatedTradeId: 't1', createdAt: new Date(2026, 7, 12, 14, 30) },
  { id: 'tx2', type: 'trade', season: 2026, teamName: 'Abad', fromTeam: 'Jared', playerId: 'p5', playerName: 'Jordan Love', assetType: 'player', relatedTradeId: 't1', createdAt: new Date(2026, 7, 12, 14, 30) },
  { id: 'tx3', type: 'drop', season: 2026, week: 2, teamName: 'Ryan', playerId: 'p9', playerName: 'Saquon Barkley', price: 68, note: 'Salary follows until 2 auctions clear', createdAt: new Date(2026, 8, 22, 10, 0) },
  { id: 'tx4', type: 'claim', season: 2026, week: 3, teamName: 'Bill', playerId: 'p9', playerName: 'Saquon Barkley', price: 68, note: 'Claimed before clearing — salary follows', createdAt: new Date(2026, 8, 29, 9, 15) },
  { id: 'tx5', type: 'clear', season: 2026, week: 4, teamName: 'Wayne', playerId: 'p11', playerName: 'DeAndre Hopkins', price: 2, note: 'Cleared 2 FAAB auctions — reset to $2', createdAt: new Date(2026, 9, 6, 11, 0) },
  { id: 'tx6', type: 'adjust', season: 2026, teamName: 'Jared', playerId: 'p1', playerName: 'Patrick Mahomes', note: 'Price map repaired to formula', createdAt: new Date(2026, 7, 14, 16, 45) },
]

// Seven weeks of plausible 2026 scoring for the in-season Dashboard
// charts. Add `&inseason=1` to the preview URL to flip out of off-season
// mode and render them.
export const previewWeeklyScores = {
  1: [
    { teamName: 'A. Zurek', points: 69.4 },
    { teamName: 'Abad', points: 117.9 },
    { teamName: 'Bill', points: 123.6 },
    { teamName: 'Cantone', points: 108.4 },
    { teamName: 'Dugan', points: 74.4 },
    { teamName: 'Faybik', points: 68.9 },
    { teamName: 'Foley', points: 78.8 },
    { teamName: 'Jared', points: 99.4 },
    { teamName: 'Jason', points: 103.4 },
    { teamName: 'M. Zurek', points: 106.3 },
    { teamName: 'Ryan', points: 108.8 },
    { teamName: 'Wayne', points: 84.9 },
  ],
  2: [
    { teamName: 'A. Zurek', points: 110.9 },
    { teamName: 'Abad', points: 108.2 },
    { teamName: 'Bill', points: 99.0 },
    { teamName: 'Cantone', points: 134.0 },
    { teamName: 'Dugan', points: 121.6 },
    { teamName: 'Faybik', points: 130.6 },
    { teamName: 'Foley', points: 84.5 },
    { teamName: 'Jared', points: 93.7 },
    { teamName: 'Jason', points: 89.7 },
    { teamName: 'M. Zurek', points: 105.0 },
    { teamName: 'Ryan', points: 111.1 },
    { teamName: 'Wayne', points: 103.6 },
  ],
  3: [
    { teamName: 'A. Zurek', points: 95.0 },
    { teamName: 'Abad', points: 79.8 },
    { teamName: 'Bill', points: 102.0 },
    { teamName: 'Cantone', points: 123.5 },
    { teamName: 'Dugan', points: 93.0 },
    { teamName: 'Faybik', points: 110.6 },
    { teamName: 'Foley', points: 106.5 },
    { teamName: 'Jared', points: 77.9 },
    { teamName: 'Jason', points: 98.0 },
    { teamName: 'M. Zurek', points: 134.7 },
    { teamName: 'Ryan', points: 58 },
    { teamName: 'Wayne', points: 91.6 },
  ],
  4: [
    { teamName: 'A. Zurek', points: 102.2 },
    { teamName: 'Abad', points: 82.8 },
    { teamName: 'Bill', points: 123.4 },
    { teamName: 'Cantone', points: 96.6 },
    { teamName: 'Dugan', points: 79.2 },
    { teamName: 'Faybik', points: 122.9 },
    { teamName: 'Foley', points: 111.6 },
    { teamName: 'Jared', points: 129.1 },
    { teamName: 'Jason', points: 127.2 },
    { teamName: 'M. Zurek', points: 114.9 },
    { teamName: 'Ryan', points: 100.3 },
    { teamName: 'Wayne', points: 71.1 },
  ],
  5: [
    { teamName: 'A. Zurek', points: 117.3 },
    { teamName: 'Abad', points: 87.1 },
    { teamName: 'Bill', points: 103.4 },
    { teamName: 'Cantone', points: 71.3 },
    { teamName: 'Dugan', points: 89.6 },
    { teamName: 'Faybik', points: 94.4 },
    { teamName: 'Foley', points: 124.6 },
    { teamName: 'Jared', points: 66.5 },
    { teamName: 'Jason', points: 66.4 },
    { teamName: 'M. Zurek', points: 112.3 },
    { teamName: 'Ryan', points: 128.1 },
    { teamName: 'Wayne', points: 110.5 },
  ],
  6: [
    { teamName: 'A. Zurek', points: 64.5 },
    { teamName: 'Abad', points: 58 },
    { teamName: 'Bill', points: 120.4 },
    { teamName: 'Cantone', points: 82.4 },
    { teamName: 'Dugan', points: 86.4 },
    { teamName: 'Faybik', points: 126.0 },
    { teamName: 'Foley', points: 120.6 },
    { teamName: 'Jared', points: 112.5 },
    { teamName: 'Jason', points: 102.1 },
    { teamName: 'M. Zurek', points: 116.4 },
    { teamName: 'Ryan', points: 131.3 },
    { teamName: 'Wayne', points: 111.4 },
  ],
  7: [
    { teamName: 'A. Zurek', points: 115.3 },
    { teamName: 'Abad', points: 111.4 },
    { teamName: 'Bill', points: 80.0 },
    { teamName: 'Cantone', points: 124.8 },
    { teamName: 'Dugan', points: 130.0 },
    { teamName: 'Faybik', points: 116.6 },
    { teamName: 'Foley', points: 58 },
    { teamName: 'Jared', points: 95.9 },
    { teamName: 'Jason', points: 114.7 },
    { teamName: 'M. Zurek', points: 69.2 },
    { teamName: 'Ryan', points: 94.0 },
    { teamName: 'Wayne', points: 119.8 },
  ],
}

// Final regular-season records for the playoff bracket preview.
export const previewTeamRecords = {
  'Jared': { wins: 11, losses: 3, ties: 0 },
  'Bill': { wins: 10, losses: 4, ties: 0 },
  'Ryan': { wins: 9, losses: 5, ties: 0 },
  'Dugan': { wins: 9, losses: 5, ties: 0 },
  'Abad': { wins: 8, losses: 6, ties: 0 },
  'Faybik': { wins: 8, losses: 6, ties: 0 },
  'Cantone': { wins: 7, losses: 7, ties: 0 },
  'Foley': { wins: 6, losses: 8, ties: 0 },
  'Wayne': { wins: 5, losses: 9, ties: 0 },
  'Jason': { wins: 4, losses: 10, ties: 0 },
  'A. Zurek': { wins: 3, losses: 11, ties: 0 },
  'M. Zurek': { wins: 2, losses: 12, ties: 0 },
}

// Seeds 1 and 2 have picked; seed 3 is on the clock.
export const previewPlayoffs = {
  season: 2026,
  selections: { 1: 'Foley', 2: 'Cantone' },
  winners: {},
}

/**
 * A held ESPN import, so the Admin review queue can be seen (and its actions
 * exercised) without waiting for a real trade to be flagged. Mirrors the two
 * shapes the queue renders: matchPlayers `problems` and reconcile
 * `reconcileReasons` + `groupmePicks`.
 */
export const previewIngests = [
  {
    id: 'gmail-preview-1',
    status: 'needs_review',
    source: 'espn-gmail',
    moves: [
      { player: 'Dak Prescott', fromTeam: 'Jared', toTeam: 'Jason' },
      { player: 'KaVontae Turpin', fromTeam: 'Jason', toTeam: 'Jared' },
    ],
    reconcileDecision: 'hold-for-review',
    reconcileReasons: [
      'Draft pick(s) present in GroupMe but not in ESPN email: 2027 R2 — must be applied manually',
    ],
    groupmePicks: [{ year: 2027, round: 2, raw: '2027 2nd' }],
    receivedAt: new Date(),
  },
]

// ── historyMatchups fixture — deterministic fake game history ──
// Three seasons of full schedules for the 12 current franchises, generated
// with a seeded LCG so every preview session renders the same charts.
// Shape matches historyMatchups/{year} docs from the ESPN import exactly.
export const previewHistoryMatchups = (() => {
  const teams = ['Jared', 'Bill', 'Ryan', 'Abad', 'Cantone', 'Faybik', 'M. Zurek', 'Wayne', 'A. Zurek', 'Dugan', 'Foley', 'Jason']
  let seed = 42
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
  // Per-team strength so luck/clutch charts show a real spread
  const base = Object.fromEntries(teams.map((t, i) => [t, 108 + (i % 5) * 8]))

  return [2023, 2024, 2025].map((season) => {
    const rows = []
    for (let week = 1; week <= 17; week++) {
      // Circle-method round robin: rotate all but the first team
      const rot = [teams[0], ...teams.slice(1 + ((week - 1) % 11)), ...teams.slice(1, 1 + ((week - 1) % 11))]
      for (let i = 0; i < 6; i++) {
        const a = rot[i]
        const b = rot[11 - i]
        const pa = Math.round((base[a] + rand() * 60 - 20) * 100) / 100
        const pb = Math.round((base[b] + rand() * 60 - 20) * 100) / 100
        const res = (x, y) => (x > y ? 'W' : x < y ? 'L' : 'T')
        rows.push(
          { week, team: a, opponent: b, points: pa, oppPoints: pb, margin: Math.round((pa - pb) * 100) / 100, result: res(pa, pb), benchPoints: Math.round(rand() * 90 * 100) / 100 },
          { week, team: b, opponent: a, points: pb, oppPoints: pa, margin: Math.round((pb - pa) * 100) / 100, result: res(pb, pa), benchPoints: Math.round(rand() * 90 * 100) / 100 },
        )
      }
    }
    return { id: String(season), season, rows }
  })
})()

// ── historyAggregates fixture — precomputed scoring & draft feeds ──
// Mirrors historyAggregates/{scoring,draft} written by the ESPN import.
export const previewHistoryAggregates = (() => {
  const teams = ['Jared', 'Bill', 'Ryan', 'Abad', 'Cantone', 'Faybik', 'M. Zurek', 'Wayne', 'A. Zurek', 'Dugan', 'Foley', 'Jason']
  let seed = 7
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
  const round = (n) => Math.round(n * 100) / 100
  const seasons = []
  const roi = []
  const positionSpend = []

  for (const season of [2021, 2022, 2023, 2024, 2025]) {
    // League scoring drifts down over the window, as it really has.
    const era = 140 - (season - 2021) * 4
    const rows = teams.map((t, i) => {
      const ppg = round(era + ((i % 6) - 2.5) * 6 + rand() * 8 - 4)
      return { team: t, ppg, games: 14, pointsFor: round(ppg * 14) }
    })
    seasons.push({
      season,
      leagueAvgPPG: round(rows.reduce((a, r) => a + r.ppg, 0) / rows.length),
      teams: rows,
    })

    for (const t of teams) {
      const spend = 180 + Math.round(rand() * 40)
      const points = round(spend * (9 + rand() * 7))
      roi.push({ season, team: t, picks: 12, spend, points, ptsPerDollar: round(points / spend) })
    }

    // QB share climbs and RB share falls across the window; kickers vanish.
    const qb = 0.14 + (season - 2021) * 0.025
    const rb = 0.44 - (season - 2021) * 0.03
    const k = season >= 2023 ? 0 : 0.01
    const te = 0.09, dst = 0.02
    const wr = 1 - qb - rb - te - dst - k
    const total = 2400
    positionSpend.push({
      season, total,
      byPosition: {
        QB: round(qb * total), RB: round(rb * total), WR: round(wr * total),
        TE: round(te * total), 'D/ST': round(dst * total), K: round(k * total),
      },
    })
  }
  return { scoring: { seasons }, draft: { positionSpend, roi } }
})()

// ── historyAggregates/lineups fixture — bench regret & roster DNA ──
export const previewHistoryLineups = (() => {
  const teams = ['Jared', 'Bill', 'Ryan', 'Abad', 'Cantone', 'Faybik', 'M. Zurek', 'Wayne', 'A. Zurek', 'Dugan', 'Foley', 'Jason']
  let seed = 99
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
  const round = (n) => Math.round(n * 100) / 100
  const rows = []
  for (const season of [2023, 2024, 2025]) {
    for (let week = 1; week <= 17; week++) {
      for (const team of teams) {
        const started = round(90 + rand() * 70)
        const regret = round(rand() * rand() * 70) // right-skewed: most weeks are small
        rows.push({
          season, week, team, started, optimal: round(started + regret), regret,
          flipped: regret > 25 && rand() > 0.72,
        })
      }
    }
  }
  const positionShare = teams.map((team, i) => {
    // Normalised so the parts always add up to the whole, the way real
    // starter-point totals do.
    const raw = {
      WR: 26 + ((i * 7) % 11),
      RB: 24 + ((i * 5) % 9),
      QB: 20 + ((i * 3) % 6),
      TE: 9,
      'D/ST': 5,
    }
    const sum = Object.values(raw).reduce((a, b) => a + b, 0)
    const total = 12000 + i * 250
    const byPosition = Object.fromEntries(
      Object.entries(raw).map(([pos, v]) => [pos, round((v / sum) * total)]),
    )
    return { team, total: round(total), byPosition }
  })
  return { sinceSeason: 2023, rows, positionShare }
})()

/** A mid-Sunday scoreboard, so the live-scores card is reviewable offline. */
export const previewLiveScores = {
  season: 2026, week: 1, problems: [],
  games: [
    { matchupId: 1, away: 'M. Zurek', home: 'Wayne', awayScore: 88.1, homeScore: 92.4, final: false },
    { matchupId: 2, away: 'Jason', home: 'Cantone', awayScore: 104.6, homeScore: 71.2, final: false },
    { matchupId: 3, away: 'Abad', home: 'Dugan', awayScore: 66.0, homeScore: 66.0, final: false },
    { matchupId: 4, away: 'A. Zurek', home: 'Jared', awayScore: 79.8, homeScore: 118.3, final: true },
    { matchupId: 5, away: 'Foley', home: 'Faybik', awayScore: 95.5, homeScore: 90.1, final: false },
    { matchupId: 6, away: 'Ryan', home: 'Bill', awayScore: 61.4, homeScore: 133.9, final: true },
  ],
}

// Rookie draft room — a 2027 board mid-draft, so the preview shows the
// live state (some picks in, one team on the clock) rather than an empty
// grid. Preview signs in as Jared, who owns 1.01 here via Wayne.
const previewRookieOrder = {
  lottery: ['Wayne', 'Foley', 'Jason', 'Faybik'],
  firstRoundLosers: ['Cantone', 'Abad', 'Dugan', 'Ryan'],
  advanced: ['M. Zurek', 'A. Zurek', 'Jared', 'Bill'],
}

const previewRookieOwners = (() => {
  const order = [
    ...previewRookieOrder.lottery,
    ...previewRookieOrder.firstRoundLosers,
    ...previewRookieOrder.advanced,
  ]
  const out = {}
  for (const round of [1, 2]) {
    order.forEach((team, i) => {
      out[`${round}.${String(i + 1).padStart(2, '0')}`] = team
    })
  }
  out['1.01'] = 'Jared'   // Wayne's first, traded
  return out
})()

export const previewRookieDraft = {
  season: 2027,
  live: false,
  testers: ['Jared', 'M. Zurek'],
  champion: 'Bill',
  order: previewRookieOrder,
  slotOwners: previewRookieOwners,
}

export const previewRookieDraftPicks = [
  { id: '2027_1.01', season: 2027, slot: '1.01', round: 1, pickNumber: 1, teamName: 'Jared',   name: 'Ryan Williams',    position: 'WR', nflTeam: 'Chicago Bears' },
  { id: '2027_1.02', season: 2027, slot: '1.02', round: 1, pickNumber: 2, teamName: 'Foley',   name: 'Nicholas Singleton', position: 'RB', nflTeam: 'Green Bay Packers' },
  { id: '2027_1.03', season: 2027, slot: '1.03', round: 1, pickNumber: 3, teamName: 'Jason',   name: 'Arch Manning',     position: 'QB', nflTeam: 'New York Giants' },
]

// Admin → Notes (agent #3) sample queue.
export const previewNotes = [
  {
    id: 'recap-2026-w3', type: 'recap', status: 'draft', week: 3, writer: 'claude',
    body: '🏈 IFFL Week 3 recap\n• Jared 141.2 def. Bill 99.4 — Bill’s pony club got put out to pasture.\n• Ryan 101 def. Abad 100.1. Abad lost by 0.9. Brutal.\n🔥 High: Jared (141.2)  🧊 Low: Bill (99.4)',
    proposedSendAt: new Date(Date.now() + 2 * 3600e3), destination: 'groupme', flags: [],
    createdAt: new Date(),
  },
  {
    id: 'recap-2026-w2', type: 'recap', status: 'approved', week: 2, writer: 'template',
    body: '🏈 IFFL Week 2 recap\n• Foley 120 def. Wayne 88', sendAt: new Date(Date.now() + 3600e3),
    destination: 'app', flags: ['188'], createdAt: new Date(Date.now() - 7 * 864e5),
  },
]

// 2026 standings for the Dashboard's StandingsReel in preview — the shape
// pollEspnStandings writes to espnStandings/{season}. Built from the seven
// preview weeks above with a round-robin schedule (circle method), so the
// records, points-for and weekly scores all agree with each other. Ties on
// record break on points-for, the league rule.
export const previewEspnStandings = (() => {
  const weeks = Object.keys(previewWeeklyScores).map(Number).sort((a, b) => a - b)
  const teams = previewWeeklyScores[weeks[0]].map((r) => r.teamName).sort()
  const rec = Object.fromEntries(teams.map((t) => [t, { wins: 0, losses: 0, ties: 0, pf: 0 }]))
  const ring = teams.slice(1)
  weeks.forEach((w, i) => {
    const pts = Object.fromEntries(previewWeeklyScores[w].map((r) => [r.teamName, r.points]))
    const order = [teams[0], ...ring.slice(i % ring.length), ...ring.slice(0, i % ring.length)]
    for (let k = 0; k < order.length / 2; k++) {
      const a = order[k], b = order[order.length - 1 - k]
      rec[a].pf += pts[a]; rec[b].pf += pts[b]
      if (pts[a] > pts[b]) { rec[a].wins++; rec[b].losses++ } else if (pts[a] < pts[b]) { rec[b].wins++; rec[a].losses++ } else { rec[a].ties++; rec[b].ties++ }
    }
  })
  const standings = teams
    .sort((a, b) => rec[b].wins - rec[a].wins || rec[b].pf - rec[a].pf)
    .map((t, i) => ({
      teamName: t, place: i + 1, pointsFor: Math.round(rec[t].pf * 100) / 100,
      record: rec[t].ties ? `${rec[t].wins}-${rec[t].losses}-${rec[t].ties}` : `${rec[t].wins}-${rec[t].losses}`,
    }))
  return { season: 2026, gamesPlayed: weeks.length, standings }
})()

/** The next week's games, mid-Sunday, for the StandingsReel "this week" column. */
export const previewStandingsBoard = { ...previewLiveScores, week: Object.keys(previewWeeklyScores).length + 1 }

// League Feed (components/LeagueFeed.jsx) — what functions/leagueFeed.js publishes.
export const previewFeed = [
  { id: 'week-2026-w3', type: 'week', season: 2026, week: 3, hidden: false, writer: 'claude', attempts: 1,
    title: 'Week 3 in review', publishedAt: new Date(Date.now() - 2 * 3600e3),
    body: 'Jared dropped 141.2 and never looked back, while Bill limped home with 99.4 — the low score of the week. The game of the week was Ryan over Abad by 0.9, which is roughly one garbage-time reception.\n\nJared sits alone on top at 3-0.' },
  { id: 'game-2026-w3-bill-v-jared', type: 'game', season: 2026, week: 3, hidden: false, writer: 'claude', attempts: 2,
    title: 'Jared 141.2, Bill 99.4', publishedAt: new Date(Date.now() - 2 * 3600e3),
    body: 'Bill’s pony club got put out to pasture. Jared won by 41.8 and it was not that close.' },
  { id: 'game-2026-w3-abad-v-ryan', type: 'game', season: 2026, week: 3, hidden: false, writer: 'template', attempts: 2,
    title: 'Ryan 101, Abad 100.1', publishedAt: new Date(Date.now() - 2 * 3600e3),
    body: 'Ryan 101, Abad 100.1. Margin: 0.9.' },
  // More than two weeks old → the archive page, not the Dashboard rail.
  { id: 'week-2026-w1', type: 'week', season: 2026, week: 1, hidden: false, writer: 'claude', attempts: 1,
    title: 'Week 1 in review', publishedAt: new Date(Date.now() - 20 * 864e5),
    body: 'Opening week: Foley put up the high score and Wayne the low. Nothing is decided, everyone is already mad.' },
  { id: 'game-2026-w1-foley-v-wayne', type: 'game', season: 2026, week: 1, hidden: false, writer: 'claude', attempts: 1,
    title: 'Foley 120, Wayne 88', publishedAt: new Date(Date.now() - 20 * 864e5),
    body: 'Foley by 32. Wayne is building for the future, starting immediately.' },
  { id: 'trade-demo', type: 'trade', season: 2026, week: null, hidden: false, writer: 'claude', attempts: 1,
    title: 'Trade: Foley ↔ Wayne', publishedAt: new Date(Date.now() - 26 * 3600e3),
    body: 'Foley gets the running back he has needed since August; Wayne gets a 2027 first and the right to say he is building for the future.' },
]

// Admin → Ask (the contractor's inbox) — one of each state, so the panel can be looked at without a Mac.
const SAMPLE_REPORT = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#0A0D1A;color:#fff;font:16px/1.5 -apple-system,system-ui,sans-serif;padding:20px}h2{color:#F4A261;font-size:20px}</style></head><body><h2>Sample report</h2><p>The real report — headline, charts and tables — appears here, exactly as it does on the Mac.</p></body></html>'
export const previewAsks = [
  { id: 'ask-3', question: 'Now show only running backs', after: 'best-keeper-value-20261128-0431', status: 'working', askedAt: new Date(Date.now() - 4 * 60e3), startedAt: new Date(Date.now() - 2 * 60e3) },
  { id: 'ask-2', question: 'Who was the biggest bust of 2026?', status: 'needs-you', askedAt: new Date(Date.now() - 3 * 3600e3), finishedAt: new Date(Date.now() - 3 * 3600e3 + 4 * 60e3),
    note: 'What counts as a "bust" — the most auction dollars for the fewest points, or the biggest drop from last season?' },
  { id: 'ask-1', question: 'Who is the best keeper value from 2026 season', status: 'done', askedAt: new Date(Date.now() - 26 * 3600e3), finishedAt: new Date(Date.now() - 26 * 3600e3 + 11 * 60e3),
    answerId: 'best-keeper-value-20261128-0431', title: 'Best keeper value, 2026 season', headline: 'The best 2026 keeper value is a $7 wide receiver.', reportHtml: SAMPLE_REPORT },
]
