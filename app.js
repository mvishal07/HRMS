const express = require('express');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const session = require('express-session');

const app = express();
const PORT = 3000;

// Database connection pool setup
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/hrm'
});

// Middleware
app.use(bodyParser.json());
app.use(session({
  secret: 'supersecretkey',
  resave: false,
  saveUninitialized: true,
}));

// Helper function to log actions into logs table
async function logAction(organisation_id, user_id, action) {
  try {
    await pool.query(
      'INSERT INTO logs (organisation_id, user_id, action) VALUES ($1, $2, $3)',
      [organisation_id, user_id, action]
    );
  } catch (err) {
    console.error('Error logging action:', err);
  }
}

// Middleware to check if user is authenticated
function isAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized' });
}

// User login
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    req.session.user = { id: user.id, organisation_id: user.organisation_id, name: user.name };
    await logAction(user.organisation_id, user.id, 'User login');
    res.json({ message: 'Login successful', user: { id: user.id, name: user.name } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// User logout
app.post('/logout', isAuthenticated, async (req, res) => {
  try {
    const user = req.session.user;
    await logAction(user.organisation_id, user.id, 'User logout');
    req.session.destroy();
    res.json({ message: 'Logout successful' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all employees
app.get('/employees', isAuthenticated, async (req, res) => {
  try {
    const organisation_id = req.session.user.organisation_id;
    const result = await pool.query('SELECT * FROM employees WHERE organisation_id = $1', [organisation_id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create employee
app.post('/employees', isAuthenticated, async (req, res) => {
  const { first_name, last_name, email, phone } = req.body;
  const organisation_id = req.session.user.organisation_id;
  const user_id = req.session.user.id;
  try {
    const result = await pool.query(
      'INSERT INTO employees (organisation_id, first_name, last_name, email, phone) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [organisation_id, first_name, last_name, email, phone]
    );
    await logAction(organisation_id, user_id, `Employee creation: ${result.rows[0].id}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update employee
app.put('/employees/:id', isAuthenticated, async (req, res) => {
  const employeeId = req.params.id;
  const { first_name, last_name, email, phone } = req.body;
  const organisation_id = req.session.user.organisation_id;
  const user_id = req.session.user.id;
  try {
    const result = await pool.query(
      'UPDATE employees SET first_name = $1, last_name = $2, email = $3, phone = $4 WHERE id = $5 AND organisation_id = $6 RETURNING *',
      [first_name, last_name, email, phone, employeeId, organisation_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    await logAction(organisation_id, user_id, `Employee update: ${employeeId}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete employee
app.delete('/employees/:id', isAuthenticated, async (req, res) => {
  const employeeId = req.params.id;
  const organisation_id = req.session.user.organisation_id;
  const user_id = req.session.user.id;
  try {
    const result = await pool.query(
      'DELETE FROM employees WHERE id = $1 AND organisation_id = $2 RETURNING *',
      [employeeId, organisation_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    await logAction(organisation_id, user_id, `Employee deletion: ${employeeId}`);
    res.json({ message: 'Employee deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all teams
app.get('/teams', isAuthenticated, async (req, res) => {
  try {
    const organisation_id = req.session.user.organisation_id;
    const result = await pool.query('SELECT * FROM teams WHERE organisation_id = $1', [organisation_id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create team
app.post('/teams', isAuthenticated, async (req, res) => {
  const { name, description } = req.body;
  const organisation_id = req.session.user.organisation_id;
  const user_id = req.session.user.id;
  try {
    const result = await pool.query(
      'INSERT INTO teams (organisation_id, name, description) VALUES ($1, $2, $3) RETURNING *',
      [organisation_id, name, description]
    );
    await logAction(organisation_id, user_id, `Team creation: ${result.rows[0].id}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update team
app.put('/teams/:id', isAuthenticated, async (req, res) => {
  const teamId = req.params.id;
  const { name, description } = req.body;
  const organisation_id = req.session.user.organisation_id;
  const user_id = req.session.user.id;
  try {
    const result = await pool.query(
      'UPDATE teams SET name = $1, description = $2 WHERE id = $3 AND organisation_id = $4 RETURNING *',
      [name, description, teamId, organisation_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Team not found' });
    }
    await logAction(organisation_id, user_id, `Team update: ${teamId}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete team
app.delete('/teams/:id', isAuthenticated, async (req, res) => {
  const teamId = req.params.id;
  const organisation_id = req.session.user.organisation_id;
  const user_id = req.session.user.id;
  try {
    const result = await pool.query(
      'DELETE FROM teams WHERE id = $1 AND organisation_id = $2 RETURNING *',
      [teamId, organisation_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Team not found' });
    }
    await logAction(organisation_id, user_id, `Team deletion: ${teamId}`);
    res.json({ message: 'Team deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get employees assigned to a team
app.get('/teams/:id/employees', isAuthenticated, async (req, res) => {
  const teamId = req.params.id;
  const organisation_id = req.session.user.organisation_id;
  try {
    const result = await pool.query(
      `SELECT e.* 
       FROM employees e 
       INNER JOIN employee_teams et ON e.id = et.employee_id 
       WHERE et.team_id = $1 AND e.organisation_id = $2`,
      [teamId, organisation_id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Assign an employee to a team
app.post('/teams/:teamId/employees/:employeeId', isAuthenticated, async (req, res) => {
  const { teamId, employeeId } = req.params;
  const organisation_id = req.session.user.organisation_id;
  const user_id = req.session.user.id;

  try {
    // Check if employee and team belong to the same organization
    const empResult = await pool.query(
      'SELECT * FROM employees WHERE id = $1 AND organisation_id = $2',
      [employeeId, organisation_id]
    );
    const teamResult = await pool.query(
      'SELECT * FROM teams WHERE id = $1 AND organisation_id = $2',
      [teamId, organisation_id]
    );

    if (empResult.rows.length === 0 || teamResult.rows.length === 0) {
      return res.status(404).json({ error: 'Employee or team not found in organization' });
    }

    // Check if assignment already exists
    const existingAssignment = await pool.query(
      'SELECT * FROM employee_teams WHERE employee_id = $1 AND team_id = $2',
      [employeeId, teamId]
    );
    if (existingAssignment.rows.length > 0) {
      return res.status(400).json({ error: 'Employee already assigned to this team' });
    }

    // Assign employee to team
    await pool.query(
      'INSERT INTO employee_teams (employee_id, team_id) VALUES ($1, $2)',
      [employeeId, teamId]
    );

    await logAction(organisation_id, user_id, `Employee-team assignment: Employee ${employeeId} assigned to Team ${teamId}`);

    res.status(201).json({ message: 'Employee assigned to team' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove employee from a team
app.delete('/teams/:teamId/employees/:employeeId', isAuthenticated, async (req, res) => {
  const { teamId, employeeId } = req.params;
  const organisation_id = req.session.user.organisation_id;
  const user_id = req.session.user.id;

  try {
    const result = await pool.query(
      'DELETE FROM employee_teams WHERE employee_id = $1 AND team_id = $2 RETURNING *',
      [employeeId, teamId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Assignment not found' });
    }
    await logAction(organisation_id, user_id, `Employee-team assignment removed: Employee ${employeeId} removed from Team ${teamId}`);
    res.json({ message: 'Employee removed from team' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`HRMS backend server listening on port ${PORT}`);
});
