const path = require('path');
const readline = require('readline');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const db = require('../models');

const { sequelize } = db;

function buildModelTableMap() {
  const map = new Map();
  Object.keys(db).forEach((key) => {
    const model = db[key];
    if (model && model.tableName) {
      map.set(key.toLowerCase(), model.tableName);
      map.set(model.tableName.toLowerCase(), model.tableName);
    }
  });
  return map;
}

const modelTableMap = buildModelTableMap();

function resolveAliases(sql) {
  // Replace unquoted model names after FROM, JOIN, INTO, UPDATE with quoted table names
  return sql.replace(
    /\b(from|join|into|update)\s+([a-zA-Z_][a-zA-Z0-9_]*)\b/gi,
    (match, keyword, identifier) => {
      const resolved = modelTableMap.get(identifier.toLowerCase());
      if (resolved) {
        return `${keyword} "${resolved}"`;
      }
      return match;
    }
  );
}

function formatCellValue(val) {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object') return JSON.stringify(val);
  if (typeof val === 'string' && val.length > 60) return `${val.slice(0, 57)}...`;
  return val;
}

function formatRowsForTable(rows) {
  return rows.map((row) => {
    const formatted = {};
    for (const [k, v] of Object.entries(row)) {
      formatted[k] = formatCellValue(v);
    }
    return formatted;
  });
}

async function listTables() {
  const [rows] = await sequelize.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name ASC`
  );
  const reverseModelMap = new Map();
  Object.keys(db).forEach((key) => {
    if (db[key]?.tableName) {
      reverseModelMap.set(db[key].tableName, key);
    }
  });
  const display = rows.map((r) => ({
    table_name: r.table_name,
    model_alias: reverseModelMap.get(r.table_name) || '-',
  }));
  console.table(display);
  console.log(`(${display.length} tables)\n`);
}

async function describeTable(target) {
  const tableName = modelTableMap.get(target.toLowerCase()) || target;
  const [rows] = await sequelize.query(
    `SELECT column_name, data_type, is_nullable, column_default
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = :tableName
     ORDER BY ordinal_position ASC`,
    { replacements: { tableName } }
  );
  if (!rows.length) {
    console.log(`Table "${tableName}" not found.\n`);
    return;
  }
  console.table(formatRowsForTable(rows));
  console.log(`(${rows.length} columns in "${tableName}")\n`);
}

async function executeInput(rawInput) {
  const trimmed = rawInput.trim().replace(/;+$/, '').trim();
  if (!trimmed) return true;

  if (trimmed === '0' || /^(exit|quit|\.exit|\.quit)$/i.test(trimmed)) {
    return false;
  }

  if (/^(help|\?)$/i.test(trimmed)) {
    console.log(`
Commands:
  select * from Task         Query any table or model name (e.g. Task, Goal, Reschedule)
  tables / show tables       List all tables and model aliases
  desc <table|model>         Show columns of a table
  0                          Close and exit
`);
    return true;
  }

  if (/^(tables|show\s+tables)$/i.test(trimmed)) {
    await listTables();
    return true;
  }

  const descMatch = trimmed.match(/^(?:desc|describe)\s+([a-zA-Z_][a-zA-Z0-9_]*)$/i);
  if (descMatch) {
    await describeTable(descMatch[1]);
    return true;
  }

  const sql = resolveAliases(trimmed);
  const start = Date.now();
  const [results, metadata] = await sequelize.query(sql);
  const elapsed = Date.now() - start;

  if (Array.isArray(results)) {
    if (results.length === 0) {
      console.log(`(0 rows) [${elapsed}ms]\n`);
    } else {
      console.table(formatRowsForTable(results));
      console.log(`(${results.length} row${results.length === 1 ? '' : 's'}) [${elapsed}ms]\n`);
    }
  } else {
    const affected = metadata?.rowCount ?? results?.rowCount ?? 0;
    console.log(`Query OK (${affected} row${affected === 1 ? '' : 's'} affected) [${elapsed}ms]\n`);
  }

  return true;
}

async function main() {
  try {
    await sequelize.authenticate();
  } catch (err) {
    console.error('Failed to connect to database:', err.message);
    process.exit(1);
  }

  console.log('\n=== MySchedule Interactive DB Shell (PostgreSQL) ===');
  console.log('Type SQL queries directly (e.g. select * from Task)');
  console.log('Type "tables" to list tables, "desc Task" to inspect columns, or "0" to exit.\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'db> ',
  });

  let isClosed = false;
  rl.on('close', () => {
    isClosed = true;
  });

  rl.prompt();

  for await (const line of rl) {
    try {
      const keepGoing = await executeInput(line);
      if (!keepGoing) {
        rl.close();
        break;
      }
    } catch (err) {
      console.error(`Error: ${err.message}\n`);
    }
    if (!isClosed && !rl.closed) {
      rl.prompt();
    }
  }

  try {
    await sequelize.close();
  } catch (_) {
    // ignore close errors
  }
  console.log('DB shell closed.');
  process.exit(0);
}

main();
