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
