import { readFileSync, writeFileSync } from 'node:fs';

interface Row {
  scenario: string;
  implementation: string;
  opsPerSec: number;
}

const resultsFile = new URL('./results/latest.json', import.meta.url);
const readmeFile = new URL('../README.md', import.meta.url);
const { node, date, rows } = JSON.parse(readFileSync(resultsFile, 'utf8')) as {
  node: string;
  date: string;
  rows: Row[];
};

const formatOps = (ops: number): string =>
  ops >= 1e6 ? `${(ops / 1e6).toFixed(1)}M` : `${Math.round(ops / 1e3)}k`;
const formatSpeedup = (ratio: number): string =>
  ratio >= 10 ? `${Math.round(ratio)}x` : `${ratio.toFixed(1)}x`;

const scenarios = [...new Set(rows.map((row) => row.scenario))];
const lines = [
  '| Scenario | Old (JS, v1.1.1) | New (TypeScript) | Speedup |',
  '| --- | ---: | ---: | ---: |'
];
for (const scenario of scenarios) {
  const old = rows.find(
    (r) => r.scenario === scenario && r.implementation === 'legacy'
  );
  const next = rows.find(
    (r) => r.scenario === scenario && r.implementation === 'current'
  );
  if (!old || !next) continue;
  lines.push(
    `| ${scenario} | ${formatOps(old.opsPerSec)} | ${formatOps(next.opsPerSec)} | **${formatSpeedup(next.opsPerSec / old.opsPerSec)}** |`
  );
}
const section = [
  '<!-- bench:start -->',
  `Operations per second, higher is better (Node ${node}, ${date.slice(0, 10)}; run-to-run noise is about ±10%).`,
  '',
  ...lines,
  '<!-- bench:end -->'
].join('\n');

const readme = readFileSync(readmeFile, 'utf8').replace(/\r\n/g, '\n');
const pattern = /<!-- bench:start -->[\s\S]*?<!-- bench:end -->/;
if (!pattern.test(readme)) {
  throw new Error('README.md is missing the bench:start / bench:end markers');
}
writeFileSync(readmeFile, readme.replace(pattern, section));
console.log('README.md benchmark table updated');
