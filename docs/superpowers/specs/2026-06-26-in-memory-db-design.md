# In-Memory Database — Design

**Date:** 2026-06-26
**Language:** JavaScript (Node, no dependencies, no build step)

## Purpose

A small database that lives entirely in memory — no disk, no SQL engine, no
query-string parsing. Everything is exposed as plain functions. It supports
schema management (create/drop tables, inspect schema) and full CRUD on rows,
with exactly two column types: `varchar` (text) and `int` (whole number).

## Architecture

One module, plain functions, no classes required.

- A **database** is a plain object returned by `createDatabase(name)`. It holds
  all state — there are no globals and nothing touches disk.
- A database holds **tables**. Each table holds a **schema** (column name → type)
  and an array of **row** objects.

```
database = {
  name: 'TestDB',
  tables: {
    T1: {
      schema: { f1: 'varchar', f2: 'int' },
      rows: [ { f1: 'hello', f2: 1 }, { f1: 'world', f2: 2 } ]
    }
  }
}
```

## Public API (`db.js`)

| Function | Returns | Notes |
| --- | --- | --- |
| `createDatabase(name)` | database object | |
| `createTable(db, tableName, columns)` | — | `columns` e.g. `{ f1: 'varchar', f2: 'int' }` |
| `dropTable(db, tableName)` | — | removes the table and all its data |
| `getSchema(db)` | `{ T1: { f1:'varchar', f2:'int' }, ... }` | helper view, not a SQL command |
| `insert(db, tableName, row)` | — | `row` e.g. `{ f1:'hello', f2:1 }` |
| `select(db, tableName, filter?)` | array of row copies | filter optional |
| `update(db, tableName, filter, changes)` | count of rows updated | |
| `remove(db, tableName, filter)` | count of rows deleted | |

### Filter

A filter is an **equality object**: `{ f1: 'hello' }` matches rows where every
listed field equals the given value. Omitting the filter matches all rows. This
also resolves the spec's cut-off operation #9 as "read all rows from T1".

### Types

- `varchar` — JavaScript string.
- `int` — whole number, validated with `Number.isInteger` (rejects floats,
  strings, `NaN`).

## Validation (strict — throws `Error` with a clear message)

- `createTable` for a table that already exists.
- `createTable` with any type other than `varchar` or `int`.
- `dropTable` / `insert` / `select` / `update` / `remove` on a missing table.
- `insert` / `update` referencing an unknown column.
- `insert` omitting a required column (every column must be provided).
- `insert` / `update` with a value whose type does not match the column type.

## Data flow

- `select`, `update`, and `remove` walk the table's `rows` array and apply the
  equality filter.
- `select` returns **copies** of the rows so callers cannot mutate stored data
  by reference.
- `update` and `remove` mutate the stored rows in place and return a count of
  affected rows.

## Files

- `db.js` — the database (the API above).
- `demo.js` — runs spec operations 1–9 with `console.log` output, ending with a
  "read all rows from T1" (operation 9). Run with `node demo.js`.

## Spec operations covered

1. Create database `TestDB`.
2. Create table `T1` with `f1` varchar, `f2` int.
3. Create table `T2` with `f1` varchar.
4. Show schema (all tables, their fields and types).
5. Drop table `T2`.
6. Insert into `T1`: `{ f1:'hello', f2:1 }`.
7. Insert into `T1`: `{ f1:'world', f2:2 }`.
8. Read rows from `T1` where `f1 = 'hello'`.
9. Read all rows from `T1`.

## Out of scope (YAGNI)

Persistence, joins, indexes, transactions, query-string parsing, non-equality
operators, and any column type beyond `varchar` and `int`.
