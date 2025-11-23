-- organisations
CREATE TABLE organisations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT now()
);

-- users
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  organisation_id INT REFERENCES organisations(id),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  created_at TIMESTAMP DEFAULT now()
);

-- employees
CREATE TABLE employees (
  id SERIAL PRIMARY KEY,
  organisation_id INT REFERENCES organisations(id),
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  email VARCHAR(255),
  phone VARCHAR(50),
  created_at TIMESTAMP DEFAULT now()
);

-- teams
CREATE TABLE teams (
  id SERIAL PRIMARY KEY,
  organisation_id INT REFERENCES organisations(id),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT now()
);

-- join table employee_teams
CREATE TABLE employee_teams (
  id SERIAL PRIMARY KEY,
  employee_id INT REFERENCES employees(id) ON DELETE CASCADE,
  team_id INT REFERENCES teams(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP DEFAULT now()
);

-- logs
CREATE TABLE logs (
  id SERIAL PRIMARY KEY,
  organisation_id INT,
  user_id INT,
  action VARCHAR(255),

  timestamp TIMESTAMP DEFAULT now()
);
