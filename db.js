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

module.exports = { createDatabase, createTable, dropTable, getSchema };
