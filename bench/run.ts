import { mkdirSync, writeFileSync } from 'node:fs';
import { Bench } from 'tinybench';
import { consume, implementations, scenarios } from './scenarios';

const quick = process.argv.includes('--quick');
const resultsDir = new URL('./results/', import.meta.url);
mkdirSync(resultsDir, { recursive: true });

interface Row {
  scenario: string;
  implementation: string;
  opsPerSec: number;
  meanNs: number;
  rme: number;
}

const rows: Row[] = [];

for (const scenario of scenarios) {
  const bench = new Bench({
    time: quick ? 100 : 500,
    warmupTime: quick ? 50 : 200
  });
  for (const impl of implementations) {
    const task = scenario.prepare(impl);
    bench.add(impl.name, () => consume(task()));
  }
  await bench.run();
  for (const task of bench.tasks) {
    const stats = task.result;
    if (!stats || !('throughput' in stats)) continue;
    rows.push({
      scenario: scenario.name,
      implementation: task.name,
      opsPerSec: Math.round(stats.throughput.mean),
      meanNs: Math.round(stats.latency.mean * 1e6),
      rme: Number(stats.throughput.rme.toFixed(2))
    });
  }
}

const table = scenarios.map((scenario) => {
  const get = (name: string) =>
    rows.find(
      (row) => row.scenario === scenario.name && row.implementation === name
    );
  const legacy = get('legacy');
  const current = get('current');
  return {
    scenario: scenario.name,
    'legacy ops/s': legacy?.opsPerSec,
    'current ops/s': current?.opsPerSec,
    speedup:
      legacy && current
        ? `${(current.opsPerSec / legacy.opsPerSec).toFixed(2)}x`
        : '-'
  };
});
console.table(table);

const outFile = new URL(
  process.argv.includes('--baseline') ? 'baseline.json' : 'latest.json',
  resultsDir
);
writeFileSync(
  outFile,
  JSON.stringify(
    { node: process.version, date: new Date().toISOString(), rows },
    null,
    2
  )
);
console.log(`wrote ${outFile.pathname}`);
