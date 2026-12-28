import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execSync} from 'node:child_process';
// un solo file mancante online annulla tutta la cache: l'elenco deve contenere solo file pubblicati, e tutti quelli che il gioco usa
const list=JSON.parse(fs.readFileSync('sw.js','utf8').match(/FILES = (\[.*?\]);/)[1]).filter(f=>f!=='./');
test('the offline list only has files that are in the repository',()=>{const t=new Set(execSync('git ls-files',{encoding:'utf8'}).split(/\r?\n/));assert.deepEqual(list.filter(f=>!t.has(f)),[])});
test('every module the game imports is available offline',()=>{const miss=[];for(const f of list.filter(f=>/^[^/]+\.js$/.test(f)))for(const m of fs.readFileSync(f,'utf8').matchAll(/from\s*['"]\.\/([^'"]+)['"]/g))if(!list.includes(m[1]))miss.push(f+' > '+m[1]);assert.deepEqual(miss,[])});
