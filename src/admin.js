const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Selectors
const loginSection = document.getElementById('login-section');
const dashboardSection = document.getElementById('dashboard-section');
const loginForm = document.getElementById('login-form');
const logoutBtn = document.getElementById('logout-btn');
const addStationForm = document.getElementById('add-station-form');
const blockUserForm = document.getElementById('block-user-form');
const stationsList = document.getElementById('stations-list');
const citySelect = document.getElementById('station-city');

// State
let token = localStorage.getItem('adminToken');

// Init
function init() {
    if (token) {
        showDashboard();
    } else {
        showLogin();
    }
}

function showLogin() {
    loginSection.classList.remove('hidden');
    dashboardSection.classList.add('hidden');
    logoutBtn.classList.add('hidden');
}

function showDashboard() {
    loginSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');
    logoutBtn.classList.remove('hidden');
    fetchStations();
}

// Auth Logic
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (!res.ok) throw new Error(data.message);

        // Verify Admin
        // For now we assume the returned token is enough, but ideally we check role
        // We can decode jwt or simple check if api allows admin actions
        // But let's check profile first to be sure
        const profileRes = await fetch(`${API_URL}/auth/profile`, {
            headers: { 'Authorization': `Bearer ${data.token}` }
        });
        const profile = await profileRes.json();

        if (profile.type !== 'admin') {
            throw new Error('Not authorized as Admin');
        }

        token = data.token;
        localStorage.setItem('adminToken', token);
        showDashboard();
    } catch (err) {
        alert(err.message);
    }
});

logoutBtn.addEventListener('click', () => {
    token = null;
    localStorage.removeItem('adminToken');
    showLogin();
});

// Station Management: the stations of the city chosen in the form
async function loadCities() {
    const res = await fetch(`${API_URL}/cities`);
    const cities = await res.json();
    citySelect.replaceChildren(...cities.map(c => new Option(c.name, c.slug)));
}

async function fetchStations() {
    try {
        if (!citySelect.options.length) await loadCities();
        const res = await fetch(`${API_URL}/cities/${citySelect.value}/stations`);
        const data = await res.json();
        renderStations(data);
    } catch (err) {
        console.error(err);
        stationsList.textContent = 'Failed to load stations';
    }
}

citySelect.addEventListener('change', fetchStations);

// Built with textContent, never innerHTML: station names are user input.
function renderStations(stations) {
    stationsList.replaceChildren(...stations.map(station => {
        const div = document.createElement('div');
        div.className = 'station-item';
        const info = document.createElement('div');
        const name = document.createElement('strong');
        name.style.color = 'var(--text-main)';
        name.textContent = station.name;
        const lines = document.createElement('div');
        lines.style.cssText = 'font-size: 0.8rem; color: var(--text-muted)';
        lines.textContent = 'Lines: ' + station.lines.map(l => `${l.line} #${l.sequence}`).join(', ');
        info.append(name, lines);
        const del = document.createElement('button');
        del.className = 'btn-danger';
        del.textContent = 'Delete';
        del.addEventListener('click', () => deleteStation(station._id));
        div.append(info, del);
        return div;
    }));
}

// Add Station
addStationForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('station-name').value;
    const linesRaw = document.getElementById('station-lines').value;
    const x = Number(document.getElementById('station-x').value);
    const y = Number(document.getElementById('station-y').value);
    const city = citySelect.value;

    try {
        let lines;
        try {
            lines = JSON.parse(linesRaw);
        } catch {
            throw new Error('Invalid JSON format for lines');
        }

        const res = await fetch(`${API_URL}/admin/stations`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ city, name, lines, x, y })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message);

        alert('Station added successfully');
        const chosen = citySelect.value;
        addStationForm.reset();
        citySelect.value = chosen;
        fetchStations(); // Refresh list
    } catch (err) {
        alert(err.message);
    }
});

// Delete Station
async function deleteStation(id) {
    if (!confirm('Are you sure you want to delete this station?')) return;

    try {
        const res = await fetch(`${API_URL}/admin/stations/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.message);
        }

        fetchStations();
    } catch (err) {
        alert(err.message);
    }
}

// Block User
blockUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = document.getElementById('user-id').value;

    try {
        const res = await fetch(`${API_URL}/admin/users/${userId}/block`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message);

        alert(data.message);
        blockUserForm.reset();
    } catch (err) {
        alert(err.message);
    }
});

// Initialize
init();
