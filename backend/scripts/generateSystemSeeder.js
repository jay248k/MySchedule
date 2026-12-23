#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { sequelize } = require('../models');

/**
 * Topologically sort tables by foreign-key dependencies (parents before children).
 */
function sortTablesByDependencies(tables, fkEdges) {
  const inDegree = new Map();
  const adj = new Map();

  for (const t of tables) {
    inDegree.set(t, 0);
    adj.set(t, new Set());
  }

  for (const { child, parent } of fkEdges) {
    if (child === parent) continue;
    if (!adj.has(parent) || !inDegree.has(child)) continue;
    if (!adj.get(parent).has(child)) {
      adj.get(parent).add(child);
      inDegree.set(child, inDegree.get(child) + 1);
    }
  }

  const queue = [];
  for (const [t, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(t);
  }
  queue.sort();

  const sorted = [];
  while (queue.length > 0) {
    const curr = queue.shift();
    sorted.push(curr);
    for (const next of adj.get(curr)) {
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) {
        queue.push(next);
        queue.sort();
      }
    }
  }

  // Append any remaining tables (e.g., circular refs) at the end
  for (const t of tables) {
    if (!sorted.includes(t)) sorted.push(t);
  }

  return sorted;
}

/**
 * Sort self-referencing rows so parents appear before children.
 */
function sortSelfReferencingRows(rows, selfFkCol) {
  if (!selfFkCol || rows.length <= 1) return rows;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const visited = new Set();
  const result = [];

  function visit(row, stack = new Set()) {
    if (!row || visited.has(row.id)) return;
    const parentId = row[selfFkCol];
    if (parentId && byId.has(parentId) && !stack.has(parentId)) {
      stack.add(row.id);
      visit(byId.get(parentId), stack);
      stack.delete(row.id);
    }
    if (!visited.has(row.id)) {
      visited.add(row.id);
      result.push(row);
    }
  }

  for (const r of rows) visit(r);
  return result;
}

async function generateSystemSeeder() {
  const qi = sequelize.getQueryInterface();
  const allTablesRaw = await qi.showAllTables();
  const tables = allTablesRaw
    .map((t) => (typeof t === 'object' && t.tableName ? t.tableName : String(t)))
    .filter((t) => t !== 'SequelizeMeta')
    .sort();

  // Fetch foreign key relationships from PostgreSQL
  const [fkRows] = await sequelize.query(`
    SELECT
      tc.table_name AS child,
      kcu.column_name AS fk_col,
      ccu.table_name AS parent
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public';
  `);

  const selfFkMap = new Map();
  for (const row of fkRows) {
    if (row.child === row.parent) {
      selfFkMap.set(row.child, row.fk_col);
    }
  }

  const orderedTables = sortTablesByDependencies(tables, fkRows);
  const snapshot = [];
  let totalRows = 0;

  for (const table of orderedTables) {
    const [rows] = await sequelize.query(`SELECT * FROM "${table}";`);
    const selfCol = selfFkMap.get(table);
    const orderedRows = selfCol ? sortSelfReferencingRows(rows, selfCol) : rows;
    if (orderedRows.length > 0) {
      snapshot.push({ table, rows: orderedRows });
      totalRows += orderedRows.length;
    }
  }

  const outPath = path.resolve(__dirname, '../seeders/systemSnapshotSeeder.js');
  const generatedAt = new Date().toISOString();

  const fileContent = `'use strict';

/**
 * Full System Snapshot Seeder
 * Generated at: ${generatedAt}
 * Tables with data: ${snapshot.length}
 * Total rows: ${totalRows}
 *
 * Run directly:   node seeders/systemSnapshotSeeder.js
 * Or Sequelize CLI: npx sequelize-cli db:seed --seed systemSnapshotSeeder.js
 */

const SEED_DATA = ${JSON.stringify(snapshot, null, 2)};

function normalizeRowsForInsert(rows) {
  return rows.map((row) => {
    const copy = {};
    for (const [k, v] of Object.entries(row)) {
      if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
        copy[k] = JSON.stringify(v);
      } else {
        copy[k] = v;
      }
    }
    return copy;
  });
}

module.exports = {
  async up(queryInterface) {
    for (const { table, rows } of SEED_DATA) {
      if (!rows || rows.length === 0) continue;
      const normalized = normalizeRowsForInsert(rows);
      const chunkSize = 250;
      for (let i = 0; i < normalized.length; i += chunkSize) {
        const chunk = normalized.slice(i, i + chunkSize);
        await queryInterface.bulkInsert(table, chunk, { ignoreDuplicates: true });
      }
    }
  },

  async down(queryInterface) {
    for (let i = SEED_DATA.length - 1; i >= 0; i--) {
      const { table } = SEED_DATA[i];
      await queryInterface.bulkDelete(table, null, {});
    }
  },
};

if (require.main === module) {
  require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
  const { sequelize } = require('../models');
  (async () => {
    const qi = sequelize.getQueryInterface();
    await module.exports.up(qi);
    console.log('System snapshot seeded successfully.');
    await sequelize.close();
  })().catch((err) => {
    console.error('Failed to run systemSnapshotSeeder:', err);
    process.exit(1);
  });
}
`;

  fs.writeFileSync(outPath, fileContent, 'utf8');
  console.log(`Generated seeder: ${outPath}`);
  console.log(`Tables exported: ${snapshot.length}, Total rows: ${totalRows}`);
  await sequelize.close();
}

generateSystemSeeder().catch((err) => {
  console.error('Error generating system seeder:', err);
  process.exit(1);
});
