# In-Memory Database Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a dependency-free in-memory database in JavaScript exposed as plain functions, covering schema management and full CRUD with two column types.

**Architecture:** A single module `db.js` exports plain functions. A database is a plain object holding tables; each table holds a schema (column → type) and an array of row objects. All state lives in the returned database object — no globals, no disk. A separate `demo.js` exercises spec operations 1–9.

**Tech Stack:** JavaScript, Node (built-in only, no dependencies, no build step). CommonJS modules (`module.exports` / `require`).

## Global Constraints

- No dependencies, no build step. Runs with `node demo.js`.
- Exactly two column types: `varchar` (string) and `int` (`Number.isInteger`).
- Strict validation: throw `Error` with a clear message on any violation.
- `select` returns copies of rows, never references to stored rows.
- Verification is via inline `node -e` checks and the demo script — no kept test files.

---

### Task 1: Schema management (`createDatabase`, `createTable`, `dropTable`, `getSchema`)

**Files:**
- Create: `db.js`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `createDatabase(name)` → `{ name, tables: {} }`
  - `createTable(db, tableName, columns)` → `undefined`; `columns` is `{ colName: 'varchar'|'int' }`. Throws if table exists or a type is invalid. Stores `db.tables[tableName] = { schema: {...columns}, rows: [] }`.
  - `dropTable(db, tableName)` → `undefined`; throws if table missing.
  - `getSchema(db)` → `{ [tableName]: { [col]: type } }` (a copy of each schema).

- [ ] **Step 1: Write `db.js` schema functions**

```js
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
```

- [ ] **Step 2: Verify schema functions**

Run:
```bash
node -e '
const db = require("./db.js");
const d = db.createDatabase("TestDB");
db.createTable(d, "T1", { f1: "varchar", f2: "int" });
db.createTable(d, "T2", { f1: "varchar" });
const a = require("assert");
a.deepStrictEqual(db.getSchema(d), { T1: { f1: "varchar", f2: "int" }, T2: { f1: "varchar" } });
db.dropTable(d, "T2");
a.deepStrictEqual(db.getSchema(d), { T1: { f1: "varchar", f2: "int" } });
a.throws(() => db.createTable(d, "T1", { x: "varchar" }), /already exists/);
a.throws(() => db.createTable(d, "T3", { x: "bogus" }), /Invalid type/);
a.throws(() => db.dropTable(d, "nope"), /does not exist/);
console.log("schema OK");
'
```
Expected: prints `schema OK`, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add db.js docs/superpowers/plans/2026-06-26-in-memory-db.md
git commit -m "feat: schema management (create/drop table, schema view)"
```

---

### Task 2: Row validation + `insert`

**Files:**
- Modify: `db.js`

**Interfaces:**
- Consumes: `getTable`, `TYPES` from Task 1.
- Produces:
  - `validateRow(table, row, { partial })` → `undefined`; internal helper. Throws on unknown column, missing column (when `!partial`), or type mismatch.
  - `insert(db, tableName, row)` → `undefined`. Requires every column present; validates types; pushes a copy of `row` onto `table.rows`.

- [ ] **Step 1: Add value-type check, `validateRow`, and `insert` to `db.js`**

Add this helper above `module.exports`:

```js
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
```

Update the exports line:

```js
module.exports = { createDatabase, createTable, dropTable, getSchema, insert };
```

- [ ] **Step 2: Verify insert + validation**

Run:
```bash
node -e '
const db = require("./db.js");
const a = require("assert");
const d = db.createDatabase("TestDB");
db.createTable(d, "T1", { f1: "varchar", f2: "int" });
db.insert(d, "T1", { f1: "hello", f2: 1 });
a.strictEqual(d.tables.T1.rows.length, 1);
a.throws(() => db.insert(d, "T1", { f1: "x" }), /Missing column "f2"/);
a.throws(() => db.insert(d, "T1", { f1: "x", f2: 1, extra: 9 }), /Unknown column "extra"/);
a.throws(() => db.insert(d, "T1", { f1: 5, f2: 1 }), /expects varchar/);
a.throws(() => db.insert(d, "T1", { f1: "x", f2: 1.5 }), /expects int/);
a.throws(() => db.insert(d, "nope", { f1: "x", f2: 1 }), /does not exist/);
console.log("insert OK");
'
```
Expected: prints `insert OK`, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add db.js
git commit -m "feat: row validation and insert"
```

---

### Task 3: Query/mutation — `select`, `update`, `remove`

**Files:**
- Modify: `db.js`

**Interfaces:**
- Consumes: `getTable`, `validateRow` from Tasks 1–2.
- Produces:
  - `matchFilter(row, filter)` → `boolean`; internal. `true` if every key in `filter` equals the row's value. Empty/undefined filter matches all.
  - `select(db, tableName, filter?)` → array of **copied** rows matching the filter.
  - `update(db, tableName, filter, changes)` → count (number) of rows updated. `changes` validated as a partial row.
  - `remove(db, tableName, filter)` → count (number) of rows deleted.

- [ ] **Step 1: Add `matchFilter`, `select`, `update`, `remove` to `db.js`**

Add above `module.exports`:

```js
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
```

Update the exports line:

```js
module.exports = { createDatabase, createTable, dropTable, getSchema, insert, select, update, remove };
```

- [ ] **Step 2: Verify select/update/remove**

Run:
```bash
node -e '
const db = require("./db.js");
const a = require("assert");
const d = db.createDatabase("TestDB");
db.createTable(d, "T1", { f1: "varchar", f2: "int" });
db.insert(d, "T1", { f1: "hello", f2: 1 });
db.insert(d, "T1", { f1: "world", f2: 2 });
a.deepStrictEqual(db.select(d, "T1", { f1: "hello" }), [{ f1: "hello", f2: 1 }]);
a.strictEqual(db.select(d, "T1").length, 2);
const copy = db.select(d, "T1", { f1: "hello" })[0];
copy.f1 = "MUT";
a.strictEqual(db.select(d, "T1", { f1: "hello" }).length, 1, "stored row must not be mutated");
a.strictEqual(db.update(d, "T1", { f1: "world" }, { f2: 99 }), 1);
a.deepStrictEqual(db.select(d, "T1", { f1: "world" }), [{ f1: "world", f2: 99 }]);
a.throws(() => db.update(d, "T1", {}, { f2: "nope" }), /expects int/);
a.strictEqual(db.remove(d, "T1", { f1: "hello" }), 1);
a.strictEqual(db.select(d, "T1").length, 1);
console.log("query OK");
'
```
Expected: prints `query OK`, exit code 0.

- [ ] **Step 3: Commit**

```bash
git add db.js
git commit -m "feat: select, update, remove"
```

---

### Task 4: Demo script (spec operations 1–9)

**Files:**
- Create: `demo.js`

**Interfaces:**
- Consumes: all of `db.js`.
- Produces: a runnable script; no exports.

- [ ] **Step 1: Write `demo.js`**

```js
'use strict';

const db = require('./db.js');

// 1. Create a database named "TestDB".
const d = db.createDatabase('TestDB');
console.log('1. Created database:', d.name);

// 2. Create table "T1" (f1 varchar, f2 int).
db.createTable(d, 'T1', { f1: 'varchar', f2: 'int' });
console.log('2. Created table T1');

// 3. Create table "T2" (f1 varchar).
db.createTable(d, 'T2', { f1: 'varchar' });
console.log('3. Created table T2');

// 4. Show the schema.
console.log('4. Schema:', JSON.stringify(db.getSchema(d)));

// 5. Drop table "T2".
db.dropTable(d, 'T2');
console.log('5. Dropped T2. Schema now:', JSON.stringify(db.getSchema(d)));

// 6. Insert into T1: f1="hello", f2=1.
db.insert(d, 'T1', { f1: 'hello', f2: 1 });
console.log('6. Inserted { f1: "hello", f2: 1 }');

// 7. Insert into T1: f1="world", f2=2.
db.insert(d, 'T1', { f1: 'world', f2: 2 });
console.log('7. Inserted { f1: "world", f2: 2 }');

// 8. Read rows from T1 where f1 = "hello".
console.log('8. Where f1="hello":', JSON.stringify(db.select(d, 'T1', { f1: 'hello' })));

// 9. Read all rows from T1.
console.log('9. All rows:', JSON.stringify(db.select(d, 'T1')));
```

- [ ] **Step 2: Run the demo**

Run: `node demo.js`
Expected output:
```
1. Created database: TestDB
2. Created table T1
3. Created table T2
4. Schema: {"T1":{"f1":"varchar","f2":"int"},"T2":{"f1":"varchar"}}
5. Dropped T2. Schema now: {"T1":{"f1":"varchar","f2":"int"}}
6. Inserted { f1: "hello", f2: 1 }
7. Inserted { f1: "world", f2: 2 }
8. Where f1="hello": [{"f1":"hello","f2":1}]
9. All rows: [{"f1":"hello","f2":1},{"f1":"world","f2":2}]
```

- [ ] **Step 3: Commit**

```bash
git add demo.js
git commit -m "feat: demo script for spec operations 1-9"
```

---

## Self-Review

**Spec coverage:**
- createDatabase/createTable/dropTable/getSchema → Task 1.
- Two column types + strict type validation + unknown/missing column → Task 2.
- insert → Task 2; select (equality filter + read-all) → Task 3; update, remove → Task 3.
- select returns copies → verified in Task 3 Step 2.
- Operations 1–9 demo → Task 4.
All spec sections map to a task.

**Placeholder scan:** No TBD/TODO; every code step shows complete code; every verification step shows the command and expected output.

**Type consistency:** `getTable`, `validateRow({ partial })`, `matchFilter`, `matchesType`, and the exported names are used consistently across tasks; exports line is extended in each task to the final set.
