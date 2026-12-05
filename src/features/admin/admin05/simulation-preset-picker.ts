import type {Scenario} from './read-contract';

export function fillSimulationPreset(
  scenarios: Scenario[], selected: string[], quota: number[], random: () => number = Math.random,
): string[] {
  const used = new Set(selected);
  const result = [...selected];
  for (const [index, target] of quota.entries()) {
    const chapterId = index + 1;
    const chapter = scenarios.filter(row => row.chapterId === chapterId);
    const remaining = target - chapter.filter(row => used.has(row.scenarioId)).length;
    if (remaining < 0) throw Error(`Chương ${chapterId} đang có nhiều tình huống hơn chỉ tiêu.`);
    const candidates = chapter.filter(row => !used.has(row.scenarioId));
    if (remaining > candidates.length) throw Error(`Chương ${chapterId} không đủ tình huống để chọn.`);
    for (let i = 0; i < remaining; i++) {
      const other = i + Math.floor(random() * (candidates.length - i));
      [candidates[i], candidates[other]] = [candidates[other], candidates[i]];
      result.push(candidates[i].scenarioId);
    }
  }
  return result;
}
