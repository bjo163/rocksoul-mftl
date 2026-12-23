import fs from 'node:fs';
import path from 'node:path';

const repo = JSON.parse(fs.readFileSync('ROCKSOUL-REPO.json', 'utf8'));
const tracked = repo.tracking?.master_todo;
const todoPath = tracked ? path.resolve(tracked) : path.resolve('ROCKSOUL-TODO.json');
const fallbackPath = path.resolve('ROCKSOUL-TODO.json');

let todo;
if (fs.existsSync(todoPath)) {
  todo = JSON.parse(fs.readFileSync(todoPath, 'utf8'));
} else if (fs.existsSync(fallbackPath)) {
  todo = JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));
} else if (process.env.GITHUB_ACTIONS === 'true') {
  console.log(`SKIP: ${repo.repository_id} contract; workspace TODO not available in isolated checkout (${tracked})`);
  process.exit(0);
} else {
  console.error(`FAIL: TODO file not found: ${tracked} (resolved to ${todoPath})`);
  console.error('Hint: run from a workspace checkout that contains the sibling todo/ folder.');
  process.exit(1);
}

const statuses = new Set(['NOT_STARTED', 'IN_PROGRESS', 'WAITING_REVIEW', 'VERIFIED', 'BLOCKED']);
const errors = [];
if (repo.schema !== 'rocksoul.repository.v1') errors.push('unsupported repository schema');
if (todo.schema !== 'rocksoul.todo.v1') errors.push('unsupported TODO schema');
if (!repo.repository_id || todo.repository_id !== repo.repository_id) errors.push('repository_id mismatch');
if (!repo.tracking || !repo.tracking.master_todo) errors.push('tracking.master_todo is required');
const ids = new Set();
for (const task of todo.tasks ?? []) {
  if (!task.id || !task.title || !statuses.has(task.status)) errors.push(`invalid task: ${task.id || '<missing>'}`);
  if (ids.has(task.id)) errors.push(`duplicate task id: ${task.id}`);
  ids.add(task.id);
  if (task.github_issue !== null && task.github_issue !== undefined && !task.github_issue.startsWith('https://github.com/')) errors.push(`invalid github_issue: ${task.id}`);
}
if (errors.length) { console.error(errors.map(error => `FAIL: ${error}`).join('\n')); process.exit(1); }
console.log(`PASS: ${repo.repository_id} contract; tasks=${todo.tasks?.length ?? 0}`);
