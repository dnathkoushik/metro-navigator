// Fixture cities with known routes (no database needed).
// Testville: S-P-Q-T on the Red Line takes 3 stops and no change; S-M-T takes 2
// stops but changes from Green to Blue at M.
const testville = {
    name: 'Testville', slug: 'testville', state: 'Test', description: 'fixture',
    lines: [
        { name: 'Red Line', stations: ['S', 'P', 'Q', 'T'] },
        { name: 'Green Line', stations: ['S', 'M'] },
        { name: 'Blue Line', stations: ['M', 'T', 'U'] }
    ]
};

// Otherville reuses a line name and a station name from Testville.
const otherville = {
    name: 'Otherville', slug: 'otherville', state: 'Test', description: 'fixture',
    lines: [{ name: 'Red Line', stations: ['Q', 'Z'] }]
};

module.exports = { testville, otherville };
