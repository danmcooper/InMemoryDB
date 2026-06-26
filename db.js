'use strict';

const TYPES = ['varchar', 'int'];

function getTable(db, tableName) {
  const table = db.tables[tableName];
  if (!table) throw new Error(`Table "${tableName}" does not exist`);
  return table;
}

function createDatabase(name) {
  return { name, tables: {} };
}

function createTable(db, tableName, columns) {
  if (db.tables[tableName]) {
    throw new Error(`Table "${tableName}" already exists`);
  }
  for (const [col, type] of Object.entries(columns)) {
    if (!TYPES.includes(type)) {
      throw new Error(`Invalid type "${type}" for column "${col}" (use varchar or int)`);
    }
  }
  db.tables[tableName] = { schema: { ...columns }, rows: [] };
}

function dropTable(db, tableName) {
  getTable(db, tableName);
  delete db.tables[tableName];
}

function getSchema(db) {
  const out = {};
  for (const [name, table] of Object.entries(db.tables)) {
    out[name] = { ...table.schema };
  }
  return out;
}

function matchesType(type, value) {
  if (type === 'varchar') return typeof value === 'string';
  if (type === 'int') return Number.isInteger(value);
  return false;
}

function validateRow(table, row, { partial }) {
  for (const col of Object.keys(row)) {
    if (!(col in table.schema)) {
      throw new Error(`Unknown column "${col}"`);
    }
  }
  for (const [col, type] of Object.entries(table.schema)) {
    if (!(col in row)) {
      if (partial) continue;
      throw new Error(`Missing column "${col}"`);
    }
    if (!matchesType(type, row[col])) {
      throw new Error(`Column "${col}" expects ${type}, got ${JSON.stringify(row[col])}`);
    }
  }
}

function insert(db, tableName, row) {
  const table = getTable(db, tableName);
  validateRow(table, row, { partial: false });
  table.rows.push({ ...row });
}

function matchFilter(row, filter) {
  if (!filter) return true;
  return Object.entries(filter).every(([k, v]) => row[k] === v);
}

function select(db, tableName, filter) {
  const table = getTable(db, tableName);
  return table.rows.filter(r => matchFilter(r, filter)).map(r => ({ ...r }));
}

function update(db, tableName, filter, changes) {
  const table = getTable(db, tableName);
  validateRow(table, changes, { partial: true });
  let count = 0;
  for (const row of table.rows) {
    if (matchFilter(row, filter)) {
      Object.assign(row, changes);
      count++;
    }
  }
  return count;
}

function remove(db, tableName, filter) {
  const table = getTable(db, tableName);
  const before = table.rows.length;
  table.rows = table.rows.filter(r => !matchFilter(r, filter));
  return before - table.rows.length;
}

module.exports = { createDatabase, createTable, dropTable, getSchema, insert, select, update, remove };
