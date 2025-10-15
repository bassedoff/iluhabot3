const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const dataFile = path.join(__dirname, 'user_data', 'users.json');

app.get('/', (req,res)=>{ res.json({status:'ok', service:'miniapp-api'}); });

app.use(cors());
app.use(express.json());

/**
 * Load users from the JSON file.  If the file does not exist or is
 * invalid, return an empty array.
 */
function loadUsers() {
  try {
    const data = fs.readFileSync(dataFile, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
}

/**
 * Save users array back to the JSON file.  Creates directories as
 * necessary.
 */
function saveUsers(users) {
  const dir = path.dirname(dataFile);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(users, null, 2), 'utf8');
}

// GET /api/users
// Returns all users or a specific user if user_id query param is provided
app.get('/api/users', (req, res) => {
  const users = loadUsers();
  const userId = req.query.user_id;
  if (userId) {
    const user = users.find(u => u.user_id === userId || String(u.user_id) === String(userId));
    return res.json(user || {});
  }
  res.json(users);
});

// POST /api/users
// Accepts a user record and inserts or updates it
app.post('/api/users', (req, res) => {
  const payload = req.body;
  if (!payload || !payload.user_id) {
    return res.status(400).json({ error: 'user_id field is required' });
  }
  const users = loadUsers();
  const existingIndex = users.findIndex(u => String(u.user_id) === String(payload.user_id));
  if (existingIndex >= 0) {
    users[existingIndex] = { ...users[existingIndex], ...payload };
  } else {
    users.push(payload);
  }
  saveUsers(users);
  res.json(payload);
});

// PUT /api/users/:id/status
// Update the reels_status of a user (for moderator use)
app.put('/api/users/:id/status', (req, res) => {
  const { id } = req.params;
  const { reels_status } = req.body;
  const users = loadUsers();
  const user = users.find(u => String(u.user_id) === String(id));
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  user.reels_status = reels_status || user.reels_status;
  user.moderated_at = new Date().toISOString();
  saveUsers(users);
  res.json(user);
});

// Fallback for unknown routes (non-API)
app.use((req,res)=>{
  if(req.path.startsWith('/api')) return res.status(404).json({error:'Not found'});
  return res.status(404).json({error:'Unknown route'});
});

app.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
});